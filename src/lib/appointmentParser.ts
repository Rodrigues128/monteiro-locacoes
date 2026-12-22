import { normalizeVenueType } from "./appointmentMatching";

function clean(value) {
  return value
    .replace(/[*_~`]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s:：=–—-]+|[\s:：=–—-]+$/g, "")
    .trim();
}

export function normalizeText(value) {
  return clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function formatPersonName(value) {
  return (value || "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .replace(/(^|\s|[-'])\p{L}/gu, (letter) => letter.toLocaleUpperCase("pt-BR"));
}

function label(lines, names) {
  const expression = new RegExp(`^(?:${names.join("|")})$`, "i");
  const prefixExpression = new RegExp(`^(?:${names.join("|")})\\s+(.+)$`, "i");
  for (const line of lines) {
    const value = clean(line);
    const separator = value.search(/[:：=]/);
    if (separator >= 0 && expression.test(normalizeText(value.slice(0, separator)))) {
      return clean(value.slice(separator + 1)) || null;
    }
    if (separator < 0) {
      const prefix = prefixExpression.exec(value);
      if (prefix) return clean(prefix[1]) || null;
    }
  }
  return null;
}

function multilineLabel(lines, names) {
  const expression = new RegExp(`^(?:${names.join("|")})$`, "i");
  for (let index = 0; index < lines.length; index += 1) {
    const value = clean(lines[index]);
    const separator = value.search(/[:：=]/);
    if (separator < 0 || !expression.test(normalizeText(value.slice(0, separator)))) continue;
    const values = [];
    const first = clean(value.slice(separator + 1));
    if (first) values.push(first);
    for (let next = index + 1; next < lines.length; next += 1) {
      const continuation = clean(lines[next]);
      if (!continuation || isDivider(continuation) || /[:：=]/.test(continuation)) break;
      values.push(continuation);
    }
    return values;
  }
  return [];
}

function date(value, referenceYear = null) {
  const numeric = value?.match(/(\d{1,4})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{2,4})/);
  if (numeric) {
    const yearFirst = numeric[1].length === 4;
    const day = Number(yearFirst ? numeric[3] : numeric[1]);
    const month = Number(numeric[2]);
    const yearText = yearFirst ? numeric[1] : numeric[3];
    const year = Number(yearText.length === 2 ? `20${yearText}` : yearText);
    return formatDate(year, month, day);
  }
  const shortNumeric = value?.match(/\b(\d{1,2})\s*[./-]\s*(\d{1,2})\b/);
  if (shortNumeric) {
    return formatDate(Number(referenceYear || new Date().getFullYear()), Number(shortNumeric[2]), Number(shortNumeric[1]));
  }
  const textual = normalizeText(value || "").match(/(\d{1,2})\s+(?:de\s+)?([a-z]+)(?:\s+(?:de\s+)?(\d{4}))?/);
  if (!textual) return null;
  const months = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const month = months.indexOf(textual[2]) + 1;
  if (!month) return null;
  return formatDate(Number(textual[3] || referenceYear || new Date().getFullYear()), month, Number(textual[1]));
}

function dateOccurrences(value, referenceYear) {
  return [...(value || "").matchAll(/\b\d{1,4}\s*[./-]\s*\d{1,2}(?:\s*[./-]\s*\d{2,4})?\b/g)]
    .map((match) => date(match[0], referenceYear))
    .filter(Boolean);
}

function nextDay(value) {
  if (!value) return null;
  const result = new Date(`${value}T12:00:00`);
  result.setDate(result.getDate() + 1);
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, "0")}-${String(result.getDate()).padStart(2, "0")}`;
}

function formatDate(year, month, day) {
  const result = new Date(Date.UTC(year, month - 1, day));
  if (result.getUTCFullYear() !== year || result.getUTCMonth() !== month - 1 || result.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function times(value) {
  const values = [...(value || "").matchAll(/\b([01]?\d|2[0-3])(?:\s*(?:h|:|hs)\s*(\d{1,2}))?\s*h?\b/gi)].map((match) => {
    const minute = match[2] === undefined ? 0 : Number(match[2]);
    return minute <= 59 ? `${String(Number(match[1])).padStart(2, "0")}:${String(minute).padStart(2, "0")}` : null;
  }).filter(Boolean);
  return { start: values[0] || null, end: values[1] || null };
}

function timeBefore(time, minutes) {
  if (!time) return null;
  const [hours, mins] = time.split(":").map(Number);
  const totalMinutes = (hours * 60 + mins - minutes + 24 * 60) % (24 * 60);
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

function timeAfterAs(value) {
  const afterAs = value?.match(/\b(?:às|as)\b\s*(.+)$/i)?.[1];
  return times(afterAs).start;
}

function amount(value) {
  const match = value?.match(/(?:R\$\s*)?([\d.]+(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const parsed = Number(match[1].includes(",") ? match[1].replace(/\./g, "").replace(",", ".") : match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function isDivider(line) {
  const value = line.trim();
  return value.length >= 3 && /^[\p{P}\p{S}_\s]+$/u.test(value);
}

function catalogServiceName(value) {
  const normalized = normalizeText(value).replace(/\s+/g, " ").trim();
  if (/^(?:jogos?|jogos? de mesas?(?: e cadeiras?)?|mesas? e cadeiras?)$/.test(normalized)) {
    return "Kit Mesas & Cadeiras";
  }
  if (/^(?:mesa de )?sinuca$/.test(normalized)) return "Sinuca";
  if (/^(?:mesa de )?pebolim$/.test(normalized)) return "Pebolim";
  return value;
}

function towelService(value) {
  const match = value.match(/^toalhas?(?:\s*\(([^()]*)\)|\s+(.+))?$/i);
  if (!match) return { name: value, color: null };
  const color = clean(match[1] || match[2] || "");
  return { name: "Toalhas", color: color || null };
}

function services(lines, serviceNotes) {
  const serviceHeading = /^(?:servicos?|produtos?|itens|brinquedos|atracoes|locacoes?|estrutura|pedido|pacote|combo)(?:\s+(?:do|da|para)\s+(?:festa|reserva|mensagem|evento|cliente))?\s*[:：=]?\s*(.*)$/i;
  const start = lines.findIndex((line) => serviceHeading.test(normalizeText(clean(line))));
  const explicitStart = start >= 0;
  const source = explicitStart ? lines.slice(start) : lines;
  const found = [];
  for (const [index, line] of source.entries()) {
    const normalized = normalizeText(line);
    if (explicitStart && index > 0 && /[:：=]/.test(line) && !/^\s*(?:[-•▪◦✓✔]|\d+[.)-])\s+/.test(line)) break;
    if (isDivider(line) || /^(?:valor|total|pagamento|sinal|observa[cç][aã]o|obs|monteiro locacoes)\b/i.test(normalized)) {
      if (explicitStart && index > 0) break;
      continue;
    }
    if (!line.trim()) continue;
    const heading = explicitStart && index === 0 ? clean(line).match(serviceHeading) : null;
    const candidate = heading?.[1] || (explicitStart || /^\s*(?:[-•▪◦✓✔]|\d+[.)-])\s+/.test(line) ? line : "");
    const serviceText = clean(candidate.replace(/^\s*(?:[-•▪◦✓✔]|\d+[.)-])\s*/, "").replace(/\s*[=–—]\s*(?:R\$\s*)?[\d.,]+\s*$/, ""));
    const gameAndTowels = serviceText.match(/^(\d+)\s*(?:x|×)?\s*jogos?\s+com\s+(?:(\d+)\s*(?:x|×)?\s*)?toalhas?(?:\s*\(([^()]*)\)|\s+(.+))?$/i);
    if (gameAndTowels) {
      found.push({ original_name: "Kit Mesas & Cadeiras", normalized_name: normalizeText("Kit Mesas & Cadeiras"), quantity: Number(gameAndTowels[1]) });
      const towel = towelService(`Toalhas${gameAndTowels[3] ? ` (${gameAndTowels[3]})` : gameAndTowels[4] ? ` ${gameAndTowels[4]}` : ""}`);
      found.push({ original_name: towel.name, normalized_name: normalizeText(towel.name), quantity: Number(gameAndTowels[2] || gameAndTowels[1]) });
      if (towel.color) serviceNotes.push(`Cor da toalha: ${towel.color}`);
      continue;
    }
    const parts = serviceText.split(/\s+\+\s+/).map(clean).filter(Boolean);
    const parsedParts = parts.map((part) => {
      const quantityMatch = part.match(/^(\d+)\s*(?:x|×)?\s+(.+)$/i);
      return {
        explicitQuantity: Boolean(quantityMatch),
        quantity: quantityMatch ? Math.max(1, Number(quantityMatch[1])) : 1,
        name: quantityMatch ? clean(quantityMatch[2]) : part,
      };
    });
    const gamesQuantity = parsedParts.find((part) => /^jogos?$/i.test(normalizeText(part.name)))?.quantity;
    parsedParts.forEach((part) => {
      const towel = towelService(part.name);
      const originalName = towel.name === "Toalhas" ? towel.name : catalogServiceName(part.name);
      const quantity = towel.name === "Toalhas" && !part.explicitQuantity && gamesQuantity
        ? gamesQuantity
        : part.quantity;
      if (towel.color) serviceNotes.push(`Cor da toalha: ${towel.color}`);
      if (originalName && !/^(?:servicos?|produtos?|itens|brinquedos|atracoes|locacoes?|estrutura|pedido|pacote|combo)$/i.test(normalizeText(originalName))) {
        found.push({ original_name: originalName, normalized_name: normalizeText(originalName), quantity });
      }
    });
  }
  return found.reduce((servicesFound, item) => {
    const existing = servicesFound.find((candidate) => candidate.normalized_name === item.normalized_name);
    if (existing) existing.quantity += item.quantity;
    else servicesFound.push(item);
    return servicesFound;
  }, []);
}

export function parseAppointmentMessage(originalText) {
  const lines = originalText.replace(/\r/g, "").split("\n");
  const fieldLines = lines.map(clean);
  const documentValue = label(fieldLines, ["cpf\\s*\\/?\\s*cnpj", "cpf\\s*(?:ou|e)\\s*cnpj", "documento", "cpf", "cnpj"])
    || originalText.match(/\b(?:cpf\s*\/?\s*cnpj|cpf|cnpj)\s*[:：=\-]?\s*([\d.\-/]+)/i)?.[1];
  const documentNumber = documentValue?.replace(/\D/g, "") || null;
  const phoneLines = multilineLabel(lines, ["telefone", "celular", "fone", "whatsapp", "contato"]);
  const phoneValues = phoneLines
    .map((value) => {
      const digits = value.replace(/\D/g, "");
      return [12, 13].includes(digits.length) && digits.startsWith("55") ? digits.slice(2) : digits;
    })
    .filter((value) => [10, 11].includes(value.length));
  if (!phoneValues.length) {
    for (const match of originalText.matchAll(/(?:\+?55\s*)?\(?\d{2}\)?[\s.-]*\d{4,5}[\s.-]*\d{4}/g)) {
      const digits = match[0].replace(/\D/g, "");
      const normalized = digits.startsWith("55") && [12, 13].includes(digits.length) ? digits.slice(2) : digits;
      if ([10, 11].includes(normalized.length)) phoneValues.push(normalized);
    }
  }
  const phone = phoneValues[0] || null;
  const eventDateValue = label(fieldLines, ["data(?:\\s+(?:do|da)\\s+)?(?:evento|festa|loca[cç][aã]o|reserva)?", "dia(?:\\s+do\\s+evento)?"])
    || originalText.match(/\b\d{1,4}\s*[./-]\s*\d{1,2}\s*[./-]\s*\d{2,4}\b/)?.[0];
  const dateValue = date(eventDateValue);
  const referenceYear = dateValue ? Number(dateValue.slice(0, 4)) : new Date().getFullYear();
  const eventDateOccurrences = dateOccurrences(eventDateValue, referenceYear);
  const deliveryDateValue = label(fieldLines, ["data\\s+(?:da\\s+)?entrega", "dia\\s+(?:da\\s+)?entrega"]);
  const pickupDateValue = label(fieldLines, ["data\\s+(?:da\\s+)?retirada", "dia\\s+(?:da\\s+)?retirada"]);
  const deliveryDate = date(deliveryDateValue, referenceYear) || dateValue;
  const pickupSchedule = label(fieldLines, ["hor[aá]rio\\s*(?:de\\s*)?retirada", "retirada"]);
  const inlinePickupDate = eventDateValue?.match(/\bretira(?:da)?\b(.+)$/i)?.[1];
  const pickupDate = date(pickupDateValue, referenceYear)
    || date(inlinePickupDate, referenceYear)
    || date(pickupSchedule, referenceYear)
    || (/dia\s+seguinte/i.test(pickupSchedule || "") ? nextDay(dateValue) : null)
    || eventDateOccurrences[1]
    || dateValue;
  const genericTime = times(label(fieldLines, ["hor[aá]rio(?:\\s*\\([^)]*\\))?", "hor[aá]rios?"]));
  const startTime = times(label(fieldLines, ["hor[aá]rio\\s*(?:de\\s*)?in[ií]cio", "in[ií]cio"])) .start || genericTime.start;
  const endTime = times(label(fieldLines, ["hor[aá]rio\\s*(?:de\\s*)?(?:t[eé]rmino|final|fim)", "t[eé]rmino", "final", "fim"])) .start || genericTime.end;
  const deliverySchedule = label(fieldLines, ["hor[aá]rio\\s*(?:de\\s*)?entrega", "entrega"]);
  const statedDeliveryTime = timeAfterAs(deliverySchedule) || times(deliverySchedule).start;
  const deliveryTime = statedDeliveryTime || timeBefore(startTime, 120);
  const pickupTime = timeAfterAs(pickupSchedule) || times(pickupSchedule).start || endTime;
  const address = multilineLabel(lines, ["endere[cç]o", "endere[cç]o\\s+(?:do|da)\\s+(?:evento|festa|entrega)", "localiza[cç][aã]o"]).join(" ")
    || label(fieldLines, ["endere[cç]o", "endere[cç]o\\s+(?:do|da)\\s+(?:evento|festa|entrega)", "localiza[cç][aã]o"])
    || null;
  const serviceNotes = [];
  const observationLines = lines.map(clean).filter((line) => /^obs(?:erva[cç][aã]o)?\b/i.test(line))
    .map((line) => clean(line.replace(/^obs(?:erva[cç][aã]o)?\b\s*[:：=]?\s*/i, "")))
    .filter(Boolean);
  const venueValue = label(fieldLines, ["local(?:\\s*\\([^)]*\\))?", "tipo\\s+de\\s+local", "espa[cç]o", "casa\\s+ou\\s+espa[cç]o\\s+alugado\\s*\\??"]);
  const venueType = normalizeVenueType(venueValue) || (normalizeText(venueValue || "") === "cada" ? "Casa" : venueValue);
  const result = {
    client: { name: formatPersonName(label(fieldLines, ["nome(?:\\s+(?:do|da)\\s+)?(?:cliente|contratante)?", "cliente", "contratante", "respons[aá]vel"])), document_number: documentNumber, phone, phone_numbers: [...new Set(phoneValues)] },
    event: { date: dateValue, delivery_date: deliveryDate, pickup_date: pickupDate, address, venue_type: venueType, start_time: startTime, end_time: endTime, delivery_time: deliveryTime, pickup_time: pickupTime },
    services: services(lines, serviceNotes),
    notes: [...new Set([...observationLines, ...serviceNotes])].join("; ") || null,
    total_amount: amount(label(fieldLines, ["valor(?:\\s+(?:total|do\\s+evento|da\\s+loca[cç][aã]o))?", "total(?:\\s+(?:geral|da\\s+reserva))?", "or[cç]amento"])),
    issues: [],
  };
  if (!result.client.name) result.issues.push({ field: "cliente.nome", message: "Nome do cliente não encontrado." });
  if (!result.event.date) result.issues.push({ field: "evento.data", message: "Data válida do evento não encontrada." });
  if (!result.event.address) result.issues.push({ field: "evento.endereco", message: "Endereço do evento não encontrado." });
  if (!result.services.length) result.issues.push({ field: "servicos", message: "Nenhum serviço foi identificado." });
  if (documentNumber && ![11, 14].includes(documentNumber.length)) result.issues.push({ field: "cliente.documento", message: "CPF/CNPJ precisa ter 11 ou 14 números." });
  if (phoneLines.some((value) => {
    const digits = value.replace(/\D/g, "");
    const normalized = [12, 13].includes(digits.length) && digits.startsWith("55") ? digits.slice(2) : digits;
    return ![10, 11].includes(normalized.length);
  })) result.issues.push({ field: "cliente.telefone", message: "Revise o telefone: use DDD e número, com 10 ou 11 dígitos." });
  if (phoneValues.length > 1) result.issues.push({ field: "cliente.telefone", message: "Mais de um telefone encontrado. Confira qual deve ser o principal." });
  return result;
}

export async function hashAppointmentMessage(message) {
  const bytes = new TextEncoder().encode(message.trim());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((item) => item.toString(16).padStart(2, "0")).join("");
}
