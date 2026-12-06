import type { ChatModel, ChatModelRequest, ChatModelTurn, ChatToolCall } from './chat-model';

/** "12.000" → 12000. */
const amount = (text: string | undefined) =>
  text === undefined ? undefined : Number(text.replace(/\./g, '').replace(',', '.'));

/**
 * A scripted stand-in for development and tests: fixed rules instead of a
 * language model, clearly marked as such. It calls the same tools as Claude.
 */
export class MockChatModel implements ChatModel {
  readonly model = 'mock-chat';
  readonly isMock = true;
  private calls = 0;

  private stream(request: ChatModelRequest, text: string): ChatModelTurn {
    // Small pieces, like a real stream.
    for (const piece of text.match(/.{1,24}/gs) ?? []) request.onText(piece);
    return { text, toolCalls: [], stop: 'end', fallback: false, raw: [{ type: 'text', text }] };
  }

  private use(name: string, input: Record<string, unknown>): ChatModelTurn {
    this.calls += 1;
    const call: ChatToolCall = { id: `mock_${this.calls}`, name, input };
    return {
      text: '',
      toolCalls: [call],
      stop: 'tool_use',
      fallback: false,
      raw: [{ type: 'tool_use', ...call }],
    };
  }

  turn(request: ChatModelRequest): Promise<ChatModelTurn> {
    const last = request.messages[request.messages.length - 1];
    if (last?.role === 'tool_results') {
      const [result] = last.results;
      const summary = (result?.content ?? '')
        .split('\n')
        .filter((line) =>
          /^(Empfehlung zum Preis|Kfz-Steuer|Kredit|Suche|Formular|Modell|RDW|Vorschläge)/.test(
            line,
          ),
        )
        .slice(0, 2)
        .join(' ');
      return Promise.resolve(
        this.stream(
          request,
          result?.isError
            ? `(Entwicklungsmodus) Das hat nicht geklappt: ${result.content}`
            : `(Entwicklungsmodus) ${summary || 'Erledigt.'}`,
        ),
      );
    }
    const text = last?.role === 'user' ? last.text : '';

    // A photo: no model to look at it, so only what arrived.
    if (last?.role === 'user' && last.photo) {
      const kb = Math.round((last.photo.data.length * 3) / 4 / 1024);
      return Promise.resolve(
        this.stream(request, `(Entwicklungsmodus) Foto erhalten: ein JPEG mit ${kb} KB.`),
      );
    }

    // A pasted listing KaufCheck already checked: its note follows the message.
    const note = text.lastIndexOf('[KaufCheck-Prüfung ');
    if (note !== -1) {
      const summary = text
        .slice(note)
        .split('\n')
        .filter((line) => line.startsWith('Empfehlung zum Preis'))
        .join(' ');
      return Promise.resolve(this.stream(request, `(Entwicklungsmodus) ${summary || 'Geprüft.'}`));
    }

    // A pasted listing: long, with the usual detail labels.
    if (text.length >= 200 && /kilometerstand|erstzulassung/i.test(text))
      return Promise.resolve(this.use('analyze_listing', {}));
    if (/finanzier/i.test(text)) {
      const price = amount(/kaufpreis\D{0,3}([\d.,]+)/i.exec(text)?.[1]);
      if (price === undefined) return Promise.resolve(this.use('show_form', { form: 'financing' }));
      const down = amount(/anzahlung\D{0,3}([\d.,]+)/i.exec(text)?.[1]);
      const months = amount(/laufzeit\D{0,3}(\d+)/i.exec(text)?.[1]);
      return Promise.resolve(
        this.use('financing', {
          price_eur: price,
          ...(down !== undefined ? { down_payment_eur: down } : {}),
          ...(months !== undefined ? { months } : {}),
        }),
      );
    }
    if (/steuer/i.test(text)) {
      // The tax form: first registration, drive and the values from the picked engine.
      // „Erstzulassung 03/2016“, or with the day „Erstzulassung 15.03.2016“.
      const registration = /erstzulassung (?:(\d{2})\.(\d{2})\.|(\d{2})\/)(\d{4})/i.exec(text);
      const drive = { benzin: 'petrol', diesel: 'diesel', elektro: 'electric' }[
        /antrieb (benzin|diesel|elektro)/i.exec(text)?.[1]?.toLowerCase() ?? ''
      ];
      if (!registration || !drive) return Promise.resolve(this.use('show_form', { form: 'tax' }));
      const ccm = amount(/hubraum\D{0,3}([\d.,]+)/i.exec(text)?.[1]);
      // Messages reach the model NFKC-normalised: „CO₂“ arrives as „CO2“.
      const co2 = amount(/co[₂2]\D{0,3}([\d.,]+)/i.exec(text)?.[1]);
      return Promise.resolve(
        this.use('vehicle_tax', {
          first_registration: registration[1]
            ? `${registration[4]}-${registration[2]}-${registration[1]}`
            : `${registration[4]}-${registration[3]}`,
          drive,
          ...(ccm !== undefined ? { displacement_ccm: ccm } : {}),
          ...(co2 !== undefined ? { co2_g_per_km: co2 } : {}),
        }),
      );
    }
    // The guided start's question for suitable models: „… bis 15.000 €, …, 3–4 Personen, …“.
    if (/passt zu mir/i.test(text)) {
      const budget = amount(/bis ([\d.]+) €/.exec(text)?.[1]);
      const people = /(\d)(?:–\d)? Personen/.exec(text)?.[0];
      const seats = people ? Number(/(\d) Personen/.exec(people)?.[1] ?? 0) : undefined;
      return Promise.resolve(
        this.use('car_advisor', {
          ...(budget !== undefined ? { budget_eur: budget } : {}),
          ...(seats ? { people: seats <= 2 ? 2 : seats <= 4 ? 4 : seats <= 5 ? 5 : 7 } : {}),
        }),
      );
    }
    if (/such|finde/i.test(text)) {
      const golf = /golf/i.test(text);
      return Promise.resolve(
        golf
          ? this.use('search_cars', { make: 'VW', model: 'Golf', price_max: 10_000 })
          : this.use('show_form', { form: 'search' }),
      );
    }
    if (/schwachstell/i.test(text))
      return Promise.resolve(this.use('model_info', { make: 'VW', model: 'Golf', year: 2014 }));
    if (/vertrag/i.test(text))
      return Promise.resolve(this.use('show_links', { pages: ['contract'] }));
    return Promise.resolve(
      this.stream(
        request,
        '(Entwicklungsmodus ohne KI) Ich bin der KaufCheck-Assistent. Füg einen Inseratstext ein oder frag nach Suche, Finanzierung, Steuer oder Schwachstellen.',
      ),
    );
  }
}
