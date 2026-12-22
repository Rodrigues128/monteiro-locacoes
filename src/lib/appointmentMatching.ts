export const EVENT_VENUE_TYPES = [
  "Casa",
  "Condomínio",
  "Residencial",
  "Espaço",
  "Ar livre",
  "Chácara",
  "Comércio",
  "Loja",
  "Empresa",
  "Mercado",
];

export function normalizeVenueType(value) {
  const normalized = (value || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
  const venueAliases = new Map([
    ["residencia", "Casa"],
    ["casa residencia", "Casa"],
    ["casa residencial", "Casa"],
    ["residencia casa", "Casa"],
  ]);
  if (venueAliases.has(normalized)) return venueAliases.get(normalized) || "";
  return EVENT_VENUE_TYPES.find((option) => option
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR") === normalized) || "";
}

export function reviewIssues(data, items) {
  const issues = [];
  if (!data.client?.name?.trim()) issues.push({ field: "cliente.nome", message: "Informe o nome do cliente." });
  if (!data.event?.date) issues.push({ field: "evento.data", message: "Informe a data do evento." });
  if (!data.event?.address?.trim()) issues.push({ field: "evento.endereco", message: "Informe o endereço do evento." });
  if (!normalizeVenueType(data.event?.venue_type)) issues.push({ field: "evento.local", message: "Selecione o tipo de local do evento." });
  if (!items.length) issues.push({ field: "servicos", message: "Informe ao menos um serviço." });
  if (items.some((item) => !item.original_name?.trim())) {
    issues.push({ field: "servicos.nome", message: "Informe o nome de cada serviço." });
  }
  if (items.some((item) => !Number.isInteger(Number(item.quantity || 1)) || Number(item.quantity || 1) < 1)) {
    issues.push({ field: "servicos.quantidade", message: "Informe uma quantidade válida para cada serviço." });
  }
  if (data.event?.start_time && data.event?.end_time && data.event.end_time <= data.event.start_time) {
    issues.push({ field: "evento.horario", message: "O horário final deve ser posterior ao horário inicial." });
  }
  if (data.total_amount !== null && data.total_amount !== undefined && Number(data.total_amount) < 0) {
    issues.push({ field: "valor", message: "O valor total não pode ser negativo." });
  }
  return issues;
}
