import {
  germanMoment,
  otherSide,
  privateSalePartErrors,
  restoreAsked,
  restoreBuyerHandover,
  restoreBuyerPart,
  restoreChecklist,
  restoreReplies,
  restoreSellerHandover,
  restoreSellerPart,
  sharedSteps,
  PRIVATE_SALE_DAYS_AFTER_ACTIVITY,
  PRIVATE_SALE_INVITE_DAYS,
  PRIVATE_SALE_MAX_OPEN,
  privateSaleDeleteAt,
  privateSaleInviteUrl,
  type BuyerHandoverInput,
  type PrivateSaleChecklist,
  type PrivateSaleCreate,
  type PrivateSaleCreated,
  type PrivateSaleDetail,
  type PrivateSaleDto,
  type PrivateSaleHandover,
  type PrivateSaleInvite,
  type PrivateSaleInvitePreview,
  type PrivateSalePart,
  type PrivateSaleParts,
  type PrivateSaleQuestions,
  type SaleQuestion,
  type SaleReplies,
  type PrivateSalesResponse,
  type SaleChecklistToggle,
  type SaleSide,
  type SellerHandover,
} from '@kaufcheck/shared';
import { Prisma } from '../generated/prisma/client';
import type { Db } from '../infrastructure/db/client';
import { randomToken, sha256 } from '../lib/crypto';
import { AppError } from '../lib/errors';
import { isUuid } from '../repositories/analysis-repository';
import type { Actor } from './actor';
import type { AnalyticsService } from './analytics-service';

const DAY_MS = 24 * 60 * 60 * 1000;

export type SaleAccess = 'owner' | 'guest';

interface SaleRow {
  id: string;
  ownerId: string;
  ownerSide: string;
  label: string;
  inviteTokenHash: string | null;
  inviteExpiresAt: Date | null;
  guestTokenHash: string | null;
  guestJoinedAt: Date | null;
  guestJoinedOnce: boolean;
  completedAt: Date | null;
  sellerPart: Prisma.JsonValue | null;
  sellerPartAt: Date | null;
  buyerPart: Prisma.JsonValue | null;
  buyerPartAt: Date | null;
  buyerQuestions: Prisma.JsonValue | null;
  buyerQuestionsAt: Date | null;
  sellerReplies: Prisma.JsonValue | null;
  sellerRepliesAt: Date | null;
  sellerHandover: Prisma.JsonValue | null;
  sellerHandoverAt: Date | null;
  buyerHandover: Prisma.JsonValue | null;
  buyerHandoverAt: Date | null;
  sellerChecklist: Prisma.JsonValue | null;
  sellerChecklistAt: Date | null;
  buyerChecklist: Prisma.JsonValue | null;
  buyerChecklistAt: Date | null;
  lastActivityAt: Date;
  createdAt: Date;
}

/** What each side saved, read field by field (see restoreSellerPart). */
function partsOf(row: SaleRow): PrivateSaleParts {
  const seller = restoreSellerPart(row.sellerPart);
  const buyer = restoreBuyerPart(row.buyerPart);
  return {
    seller:
      seller && row.sellerPartAt
        ? { values: seller, updatedAt: row.sellerPartAt.toISOString() }
        : null,
    buyer:
      buyer && row.buyerPartAt ? { values: buyer, updatedAt: row.buyerPartAt.toISOString() } : null,
  };
}

/** The buyer's questions and the seller's answers, as stored. */
function questionsOf(row: SaleRow): PrivateSaleQuestions {
  const asked = restoreAsked(row.buyerQuestions);
  const replies = restoreReplies(row.sellerReplies);
  return {
    asked:
      asked && row.buyerQuestionsAt
        ? { values: asked, updatedAt: row.buyerQuestionsAt.toISOString() }
        : null,
    replies:
      replies && row.sellerRepliesAt
        ? { values: replies, updatedAt: row.sellerRepliesAt.toISOString() }
        : null,
  };
}

/** The seller's handover entries and the buyer's confirmation, as stored. */
function handoverOf(row: SaleRow): PrivateSaleHandover {
  const seller = restoreSellerHandover(row.sellerHandover);
  const buyer = restoreBuyerHandover(row.buyerHandover);
  return {
    seller:
      seller && row.sellerHandoverAt
        ? { values: seller, updatedAt: row.sellerHandoverAt.toISOString() }
        : null,
    buyer:
      buyer && row.buyerHandoverAt
        ? { values: buyer, updatedAt: row.buyerHandoverAt.toISOString() }
        : null,
  };
}

/**
 * The steps each side has ticked off after the handover: the viewer's own all, the other
 * side's only those the viewer waits for, and nothing about the rest.
 */
function checklistOf(row: SaleRow, viewer: SaleSide): PrivateSaleChecklist {
  const deregistered = restoreSellerPart(row.sellerPart)?.registration === 'deregistered';
  const ticksOf = (side: SaleSide) => {
    const at = side === 'seller' ? row.sellerChecklistAt : row.buyerChecklistAt;
    if (!at) return null;
    const ticks = restoreChecklist(
      side,
      side === 'seller' ? row.sellerChecklist : row.buyerChecklist,
    );
    if (side === viewer) return { values: ticks, updatedAt: at.toISOString() };
    const shared = sharedSteps(side, deregistered);
    const seen = Object.fromEntries(
      Object.entries(ticks).filter(([step]) => shared.includes(step)),
    );
    const latest = Object.values(seen).sort().at(-1);
    return latest ? { values: seen, updatedAt: latest } : null;
  };
  return { seller: ticksOf('seller'), buyer: ticksOf('buyer') };
}

/** The seller enters the handover, the buyer confirms the entries they saw. */
export type SaleHandoverInput =
  { seller: SellerHandover } | { buyer: Pick<BuyerHandoverInput, 'version'> & { note: string } };

/** A handover needs both sides: the owner's counterpart has not joined, or has left. */
const otherNotThere = (side: SaleSide) =>
  new AppError('FORBIDDEN', {
    message:
      side === 'seller'
        ? 'Der Käufer ist nicht dabei. Die Übergabe tragt ihr ein, wenn er über deinen Link beigetreten ist.'
        : 'Der Verkäufer ist nicht dabei. Die Übergabe tragt ihr ein, wenn er über deinen Link beigetreten ist.',
  });

const handoverChanged = () =>
  new AppError('FORBIDDEN', {
    message:
      'Der Verkäufer hat die Übergabe gerade geändert. Sieh sie dir noch einmal an und bestätige dann.',
  });

/** The buyer saves which questions to ask, the seller the answers. */
export type SaleQuestionsInput = { asked: SaleQuestion[] } | { replies: SaleReplies };

const buyerGone = () =>
  new AppError('FORBIDDEN', {
    message: 'Der Käufer ist nicht mehr dabei; deine Antworten sind nicht gespeichert.',
  });

const completed = () =>
  new AppError('FORBIDDEN', {
    message: 'Die Übergabe ist abgeschlossen; ändern lässt sich dieser Kauf nicht mehr.',
  });

/** How far a handover may lie ahead of the server's clock. */
const CLOCK_TOLERANCE_MS = 5 * 60 * 1000;

/** After the handover both sides stay until the sale is deleted; a guest can still leave. */
const staysAfterHandover = () =>
  new AppError('FORBIDDEN', {
    message:
      'Die Übergabe ist abgeschlossen: Die andere Seite bleibt dabei, bis der Kauf gelöscht wird. Du kannst ihn nur noch ganz löschen.',
  });

const asSide = (value: string): SaleSide => (value === 'buyer' ? 'buyer' : 'seller');

const notFound = () =>
  new AppError('NOT_FOUND', {
    message:
      'Diesen Kauf haben wir nicht gefunden. Vielleicht wurde er gelöscht, du bist nicht angemeldet, oder du hast die Einladung in einem anderen Browser angenommen.',
  });

const invalidInvite = () =>
  new AppError('NOT_FOUND', {
    message:
      'Dieser Einladungslink gilt nicht (mehr). Bitte die andere Seite, dir einen neuen Link zu schicken.',
  });

const signInFirst = () =>
  new AppError('UNAUTHENTICATED', {
    message: 'Melde dich an, um einen gemeinsamen Kauf anzulegen.',
  });

function requireUser(actor: Actor): string {
  if (!actor.userId) throw signInFirst();
  return actor.userId;
}

/**
 * Privatkauf-Begleiter: sales that seller and buyer go through together.
 * The owner (an account) invites the other side by a link that is shown once;
 * whoever accepts it becomes the guest and gets an access token in a cookie
 * that only this sale's API paths receive. Only hashes of both tokens are stored.
 */
export class PrivateSaleService {
  constructor(
    private readonly db: Db,
    private readonly analytics: AnalyticsService,
    private readonly options: { siteUrl: string; now: () => Date },
  ) {}

  private now(): Date {
    return this.options.now();
  }

  private toDto(row: SaleRow, access: SaleAccess): PrivateSaleDto {
    const now = this.now();
    const ownerSide = asSide(row.ownerSide);
    const inviteOpen =
      row.inviteTokenHash !== null &&
      row.inviteExpiresAt !== null &&
      row.inviteExpiresAt.getTime() > now.getTime();
    return {
      id: row.id,
      label: row.label,
      you: access === 'owner' ? ownerSide : otherSide(ownerSide),
      access,
      counterpart: row.guestJoinedAt ? 'joined' : inviteOpen ? 'invited' : 'none',
      inviteExpiresAt:
        access === 'owner' && inviteOpen && row.inviteExpiresAt
          ? row.inviteExpiresAt.toISOString()
          : null,
      createdAt: row.createdAt.toISOString(),
      lastActivityAt: row.lastActivityAt.toISOString(),
      completedAt: row.completedAt?.toISOString() ?? null,
      deleteAt: privateSaleDeleteAt(row.completedAt, row.lastActivityAt).toISOString(),
    };
  }

  private toDetail(row: SaleRow, access: SaleAccess): PrivateSaleDetail {
    return {
      ...this.toDto(row, access),
      parts: partsOf(row),
      questions: questionsOf(row),
      handover: handoverOf(row),
      checklist: checklistOf(
        row,
        access === 'owner' ? asSide(row.ownerSide) : otherSide(asSide(row.ownerSide)),
      ),
    };
  }

  /** A new invitation: the token is returned once, only its hash is stored. */
  private newInvite(): { token: string; hash: string; expiresAt: Date } {
    const token = randomToken(32);
    return {
      token,
      hash: sha256(token),
      expiresAt: new Date(this.now().getTime() + PRIVATE_SALE_INVITE_DAYS * DAY_MS),
    };
  }

  private inviteDto(invite: { token: string; expiresAt: Date }): PrivateSaleInvite {
    return {
      url: privateSaleInviteUrl(this.options.siteUrl, invite.token),
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  /** Who may open the sale: its owner, or the guest with the token from the cookie. */
  private accessOf(actor: Actor, row: SaleRow, guestToken: string | undefined): SaleAccess | null {
    if (actor.userId && actor.userId === row.ownerId) return 'owner';
    if (guestToken && row.guestTokenHash && sha256(guestToken) === row.guestTokenHash)
      return 'guest';
    return null;
  }

  private async load(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
  ): Promise<{ row: SaleRow; access: SaleAccess }> {
    if (!isUuid(id)) throw notFound();
    const row = await this.db.privateSale.findUnique({ where: { id } });
    const access = row ? this.accessOf(actor, row, guestToken) : null;
    // Without access the sale looks the same as one that does not exist; past its deletion
    // date it is gone, also before the next maintenance run removes it.
    if (!row || !access || this.expired(row)) throw notFound();
    return { row, access };
  }

  private expired(row: Pick<SaleRow, 'completedAt' | 'lastActivityAt'>): boolean {
    return privateSaleDeleteAt(row.completedAt, row.lastActivityAt) <= this.now();
  }

  async list(actor: Actor): Promise<PrivateSalesResponse> {
    const userId = requireUser(actor);
    const rows = await this.db.privateSale.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: rows.filter((row) => !this.expired(row)).map((row) => this.toDto(row, 'owner')),
      limit: PRIVATE_SALE_MAX_OPEN,
    };
  }

  async create(actor: Actor, input: PrivateSaleCreate): Promise<PrivateSaleCreated> {
    const userId = requireUser(actor);
    const invite = this.newInvite();
    const now = this.now();
    const row = await this.db.$transaction(async (tx) => {
      // Locks the user so that parallel requests cannot pass the limit together.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR NO KEY UPDATE`;
      // The account was deleted in the meantime.
      if (locked.length === 0) throw signInFirst();
      // Not those past their deletion date: they are gone for the owner already.
      const open = await tx.privateSale.count({
        where: {
          ownerId: userId,
          completedAt: null,
          lastActivityAt: {
            gt: new Date(now.getTime() - PRIVATE_SALE_DAYS_AFTER_ACTIVITY * DAY_MS),
          },
        },
      });
      if (open >= PRIVATE_SALE_MAX_OPEN)
        // Not a plan limit: the same for every account.
        throw new AppError('FORBIDDEN', {
          message: `Du kannst bis zu ${PRIVATE_SALE_MAX_OPEN} offene Käufe gleichzeitig haben. Lösche einen, um Platz zu schaffen.`,
          details: { limit: PRIVATE_SALE_MAX_OPEN, used: open },
        });
      return tx.privateSale.create({
        data: {
          ownerId: userId,
          ownerSide: input.side,
          label: input.label,
          inviteTokenHash: invite.hash,
          inviteExpiresAt: invite.expiresAt,
          lastActivityAt: now,
          createdAt: now,
        },
      });
    });
    this.analytics.track('private_sale_created', undefined, actor);
    return { sale: this.toDetail(row, 'owner'), invite: this.inviteDto(invite) };
  }

  async get(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
  ): Promise<{ sale: PrivateSaleDetail; access: SaleAccess }> {
    const { row, access } = await this.load(actor, id, guestToken);
    return { sale: this.toDetail(row, access), access };
  }

  /**
   * Saves the caller's own part of the contract; `parse` checks the input against the
   * side's schema. Then the contract's own checks, as for the PDF.
   */
  async savePart(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
    parse: (side: SaleSide) => PrivateSalePart,
  ): Promise<{ sale: PrivateSaleDetail; access: SaleAccess }> {
    const { row, access } = await this.load(actor, id, guestToken);
    if (row.completedAt) throw completed();
    const ownerSide = asSide(row.ownerSide);
    const side = access === 'owner' ? ownerSide : otherSide(ownerSide);
    const values = parse(side);
    const errors = privateSalePartErrors(side, values, this.now());
    const first = Object.values(errors)[0];
    if (first)
      throw new AppError('VALIDATION_ERROR', {
        message: first,
        details: {
          fieldErrors: Object.fromEntries(
            Object.entries(errors).map(([field, message]) => [field, [message]]),
          ),
        },
      });
    const now = this.now();
    const json = values as Prisma.InputJsonValue;
    // Not after the sale was completed, and for a guest only while still the guest.
    const { count } = await this.db.privateSale.updateMany({
      where: {
        id: row.id,
        completedAt: null,
        ...(access === 'guest' ? { guestTokenHash: row.guestTokenHash } : {}),
      },
      data:
        side === 'seller'
          ? { sellerPart: json, sellerPartAt: now, lastActivityAt: now }
          : { buyerPart: json, buyerPartAt: now, lastActivityAt: now },
    });
    if (count === 0) {
      const { row: current } = await this.load(actor, id, guestToken);
      throw current.completedAt ? completed() : notFound();
    }
    return this.get(actor, id, guestToken);
  }

  /**
   * Saves the caller's own side of the questions: the buyer which ones to ask, the seller the
   * answers. `parse` checks the input against the side's schema.
   */
  async saveQuestions(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
    parse: (side: SaleSide) => SaleQuestionsInput,
  ): Promise<{ sale: PrivateSaleDetail; access: SaleAccess }> {
    const { row, access } = await this.load(actor, id, guestToken);
    if (row.completedAt) throw completed();
    const ownerSide = asSide(row.ownerSide);
    const side = access === 'owner' ? ownerSide : otherSide(ownerSide);
    const input = parse(side);
    // Answers are written for the buyer who is there: they go when the buyer goes, so they are
    // not saved without a buyer, nor for one who left meanwhile.
    if ('replies' in input && !row.guestTokenHash) throw buyerGone();
    const now = this.now();
    const tiedToGuest = access === 'guest' || 'replies' in input;
    // Not after the sale was completed, and for a guest only while still the guest.
    const { count } = await this.db.privateSale.updateMany({
      where: {
        id: row.id,
        completedAt: null,
        ...(tiedToGuest ? { guestTokenHash: row.guestTokenHash } : {}),
      },
      data:
        'asked' in input
          ? { buyerQuestions: input.asked, buyerQuestionsAt: now, lastActivityAt: now }
          : {
              sellerReplies: input.replies as Prisma.InputJsonValue,
              sellerRepliesAt: now,
              lastActivityAt: now,
            },
    });
    if (count === 0) {
      const { row: current } = await this.load(actor, id, guestToken);
      if (current.completedAt) throw completed();
      throw access === 'owner' ? buyerGone() : notFound();
    }
    return this.get(actor, id, guestToken);
  }

  /**
   * The handover: the seller enters what is handed over and confirms the price was paid in
   * full; the buyer confirms the entries they saw, which completes the sale. `parse` checks
   * the input against the side's schema.
   */
  async saveHandover(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
    parse: (side: SaleSide) => SaleHandoverInput,
  ): Promise<{ sale: PrivateSaleDetail; access: SaleAccess }> {
    const { row, access } = await this.load(actor, id, guestToken);
    if (row.completedAt) throw completed();
    const ownerSide = asSide(row.ownerSide);
    const side = access === 'owner' ? ownerSide : otherSide(ownerSide);
    // Both sides take part: no handover while the owner is on their own.
    if (!row.guestTokenHash) throw otherNotThere(side);
    const input = parse(side);
    const now = this.now();
    if ('seller' in input) {
      // Entered when it happens: in Germany, not later than now and not before the sale began.
      const { date, time } = input.seller;
      // A few minutes ahead are fine: a device clock that runs a little fast.
      const latest = germanMoment(new Date(now.getTime() + CLOCK_TOLERANCE_MS));
      const refuse = (field: 'date' | 'time', message: string) =>
        new AppError('VALIDATION_ERROR', {
          message,
          details: { fieldErrors: { [field]: [message] } },
        });
      if (date > latest.date)
        throw refuse(
          'date',
          'Das Datum liegt in der Zukunft. Bestätige die Übergabe, wenn sie war.',
        );
      if (date === latest.date && time > latest.time)
        throw refuse(
          'time',
          'Die Uhrzeit liegt in der Zukunft. Bestätige die Übergabe, wenn sie war.',
        );
      if (date < germanMoment(row.createdAt).date)
        throw refuse('date', 'Das Datum liegt vor dem Tag, an dem dieser Kauf angelegt wurde.');
    } else if (!row.sellerHandoverAt) {
      throw new AppError('FORBIDDEN', {
        message: 'Der Verkäufer hat die Übergabe noch nicht eingetragen.',
      });
    } else if (input.buyer.version !== row.sellerHandoverAt.toISOString()) {
      // Only the entries the buyer saw.
      throw handoverChanged();
    }
    // Not after the sale was completed, and only while the guest is still the same; the buyer
    // only for the entries they saw, and with that the sale is completed.
    const { count } = await this.db.privateSale.updateMany({
      where: {
        id: row.id,
        completedAt: null,
        guestTokenHash: row.guestTokenHash,
        ...('buyer' in input ? { sellerHandoverAt: row.sellerHandoverAt } : {}),
      },
      data:
        'seller' in input
          ? {
              sellerHandover: input.seller as Prisma.InputJsonValue,
              sellerHandoverAt: now,
              lastActivityAt: now,
            }
          : {
              buyerHandover: { note: input.buyer.note },
              buyerHandoverAt: now,
              completedAt: now,
              lastActivityAt: now,
            },
    });
    if (count === 0) {
      const { row: current } = await this.load(actor, id, guestToken);
      if (current.completedAt) throw completed();
      if (current.guestTokenHash !== row.guestTokenHash) throw otherNotThere(side);
      throw handoverChanged();
    }
    if ('buyer' in input) this.analytics.track('private_sale_completed', undefined, actor);
    return this.get(actor, id, guestToken);
  }

  /**
   * The seller takes back the handover entries, e.g. when the money is not there after all;
   * only until the buyer confirms.
   */
  async withdrawHandover(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
  ): Promise<{ sale: PrivateSaleDetail; access: SaleAccess }> {
    const { row, access } = await this.load(actor, id, guestToken);
    if (row.completedAt) throw completed();
    const ownerSide = asSide(row.ownerSide);
    if ((access === 'owner' ? ownerSide : otherSide(ownerSide)) !== 'seller')
      throw new AppError('FORBIDDEN', {
        message: 'Nur der Verkäufer kann seine Angaben zur Übergabe zurücknehmen.',
      });
    const now = this.now();
    const { count } = await this.db.privateSale.updateMany({
      where: { id: row.id, completedAt: null, guestTokenHash: row.guestTokenHash },
      data: { sellerHandover: Prisma.DbNull, sellerHandoverAt: null, lastActivityAt: now },
    });
    if (count === 0) {
      const { row: current } = await this.load(actor, id, guestToken);
      if (current.completedAt) throw completed();
    }
    return this.get(actor, id, guestToken);
  }

  /**
   * After the handover each side ticks off what it has done, also while the other side is no
   * longer there. One step at a time, so that two open tabs do not undo each other's ticks.
   */
  async saveChecklist(
    actor: Actor,
    id: string,
    guestToken: string | undefined,
    parse: (side: SaleSide) => SaleChecklistToggle,
  ): Promise<{ sale: PrivateSaleDetail; access: SaleAccess }> {
    let { row, access } = await this.load(actor, id, guestToken);
    if (!row.completedAt)
      throw new AppError('FORBIDDEN', {
        message: 'Abhaken könnt ihr, sobald die Übergabe abgeschlossen ist.',
      });
    const ownerSide = asSide(row.ownerSide);
    const side = access === 'owner' ? ownerSide : otherSide(ownerSide);
    const { step, done } = parse(side);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const now = this.now();
      const ticks = restoreChecklist(
        side,
        side === 'seller' ? row.sellerChecklist : row.buyerChecklist,
      );
      // A step ticked again keeps the time it was first ticked.
      const { [step]: ticked, ...others } = ticks;
      const next = done ? { ...others, [step]: ticked ?? now.toISOString() } : others;
      const at = side === 'seller' ? row.sellerChecklistAt : row.buyerChecklistAt;
      // Only on the list as read, and a guest only while still there. Not as activity: after
      // the handover it moves nothing, and would tell the other side when hidden steps change.
      const { count } = await this.db.privateSale.updateMany({
        where: {
          id: row.id,
          ...(access === 'guest' ? { guestTokenHash: row.guestTokenHash } : {}),
          ...(side === 'seller' ? { sellerChecklistAt: at } : { buyerChecklistAt: at }),
        },
        data: {
          ...(side === 'seller'
            ? { sellerChecklist: next, sellerChecklistAt: now }
            : { buyerChecklist: next, buyerChecklistAt: now }),
        },
      });
      if (count > 0) return this.get(actor, id, guestToken);
      // Changed in another tab in this very moment: once more on the list as it is now.
      ({ row, access } = await this.load(actor, id, guestToken));
    }
    throw new AppError('FORBIDDEN', {
      message: 'Die Liste hat sich gerade geändert. Bitte versuch es noch einmal.',
    });
  }

  /** A new link for the other side; the previous one stops working. */
  async invite(actor: Actor, id: string): Promise<PrivateSaleInvite> {
    const { row, access } = await this.load(actor, id, undefined);
    if (access !== 'owner') throw notFound();
    if (row.completedAt)
      throw new AppError('FORBIDDEN', { message: 'Die Übergabe ist schon abgeschlossen.' });
    const invite = this.newInvite();
    // Only while nobody has joined, also if someone accepts in this very moment.
    const { count } = await this.db.privateSale.updateMany({
      where: { id: row.id, guestJoinedAt: null, completedAt: null },
      data: {
        inviteTokenHash: invite.hash,
        inviteExpiresAt: invite.expiresAt,
        lastActivityAt: this.now(),
      },
    });
    if (count === 0)
      throw new AppError('FORBIDDEN', {
        message:
          'Die andere Seite ist schon dabei. Soll jemand anderes beitreten, entferne sie zuerst.',
      });
    return this.inviteDto(invite);
  }

  private async openInvite(token: string): Promise<SaleRow> {
    const row = await this.db.privateSale.findUnique({ where: { inviteTokenHash: sha256(token) } });
    if (
      !row ||
      row.guestJoinedAt ||
      row.completedAt ||
      !row.inviteExpiresAt ||
      row.inviteExpiresAt.getTime() <= this.now().getTime()
    )
      throw invalidInvite();
    return row;
  }

  async previewInvite(actor: Actor, token: string): Promise<PrivateSaleInvitePreview> {
    const row = await this.openInvite(token);
    return {
      label: row.label,
      you: otherSide(asSide(row.ownerSide)),
      expiresAt: row.inviteExpiresAt!.toISOString(),
      own: actor.userId === row.ownerId,
    };
  }

  /** Accepts an invitation: returns the guest's access token for the cookie, and when the sale is deleted. */
  async acceptInvite(
    actor: Actor,
    token: string,
  ): Promise<{ id: string; guestToken: string; deleteAt: Date }> {
    const row = await this.openInvite(token);
    if (actor.userId === row.ownerId)
      throw new AppError('FORBIDDEN', {
        message: 'Das ist dein eigener Kauf. Schick den Link an die andere Seite.',
      });
    const guestToken = randomToken(32);
    const now = this.now();
    // Only one person can accept: the link is used up in the same step.
    const { count } = await this.db.privateSale.updateMany({
      where: {
        id: row.id,
        inviteTokenHash: row.inviteTokenHash,
        guestJoinedAt: null,
        completedAt: null,
      },
      data: {
        inviteTokenHash: null,
        inviteExpiresAt: null,
        guestTokenHash: sha256(guestToken),
        guestJoinedAt: now,
        guestJoinedOnce: true,
        lastActivityAt: now,
      },
    });
    if (count === 0) throw invalidInvite();
    // Each sale once, not again for a guest invited after the first one left.
    if (!row.guestJoinedOnce) this.analytics.track('private_sale_joined', undefined, actor);
    return { id: row.id, guestToken, deleteAt: privateSaleDeleteAt(null, now) };
  }

  /**
   * The owner removes the other side, or the guest leaves: the guest's access
   * ends. Returns who did it, so that a leaving guest's cookie can be cleared.
   */
  async removeGuest(actor: Actor, id: string, guestToken: string | undefined): Promise<SaleAccess> {
    const { row, access } = await this.load(actor, id, guestToken);
    if (access === 'owner' && row.completedAt) throw staysAfterHandover();
    const guestSide = otherSide(asSide(row.ownerSide));
    // Removes only the guest that was there when the request came, not one who joined since,
    // and with them what they filled in: their part of the contract, their questions or
    // answers, their ticks after the handover. The owner only until the handover is completed.
    const [removed] = await this.db.$transaction([
      this.db.privateSale.updateMany({
        where: {
          id: row.id,
          guestTokenHash: row.guestTokenHash,
          ...(access === 'owner' ? { completedAt: null } : {}),
        },
        data: {
          ...(guestSide === 'seller'
            ? {
                sellerPart: Prisma.DbNull,
                sellerPartAt: null,
                sellerReplies: Prisma.DbNull,
                sellerRepliesAt: null,
                sellerChecklist: Prisma.DbNull,
                sellerChecklistAt: null,
              }
            : {
                buyerPart: Prisma.DbNull,
                buyerPartAt: null,
                buyerQuestions: Prisma.DbNull,
                buyerQuestionsAt: null,
                buyerChecklist: Prisma.DbNull,
                buyerChecklistAt: null,
              }),
          guestTokenHash: null,
          guestJoinedAt: null,
          inviteTokenHash: null,
          inviteExpiresAt: null,
          lastActivityAt: this.now(),
        },
      }),
      // Until the buyer confirms, the seller's answers and the handover are for the buyer who is
      // there: without a guest they go. After the completion they stay until the sale is
      // deleted: that is the record both confirmed.
      this.db.privateSale.updateMany({
        where: { id: row.id, completedAt: null, guestTokenHash: null },
        data: {
          sellerReplies: Prisma.DbNull,
          sellerRepliesAt: null,
          sellerHandover: Prisma.DbNull,
          sellerHandoverAt: null,
          buyerHandover: Prisma.DbNull,
          buyerHandoverAt: null,
        },
      }),
    ]);
    if (removed.count === 0 && access === 'owner') {
      // Completed in this very moment.
      const { row: current } = await this.load(actor, id, guestToken);
      if (current.completedAt) throw staysAfterHandover();
    }
    return access;
  }

  /** Deletes the sale with everything in it; only its owner can. */
  async remove(actor: Actor, id: string, guestToken: string | undefined): Promise<void> {
    const { row, access } = await this.load(actor, id, guestToken);
    if (access !== 'owner')
      throw new AppError('FORBIDDEN', {
        message: 'Löschen kann nur, wer den Kauf angelegt hat. Du kannst ihn verlassen.',
      });
    await this.db.privateSale.delete({ where: { id: row.id } });
  }
}
