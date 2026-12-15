import type { CategoriaDocumento, DocumentoInscricao } from "./api";

export const CATEGORIAS: { valor: CategoriaDocumento; rotulo: string; obrigatorio: boolean }[] = [
  { valor: "RG", rotulo: "RG", obrigatorio: true },
  { valor: "CPF", rotulo: "CPF", obrigatorio: true },
  { valor: "COMPROVANTE_RESIDENCIA", rotulo: "Comprovante de residência", obrigatorio: true },
  { valor: "COMPROVANTE_RENDA", rotulo: "Comprovante de renda", obrigatorio: true },
  { valor: "HISTORICO_ESCOLAR", rotulo: "Histórico escolar", obrigatorio: true },
  { valor: "OUTRO", rotulo: "Outro (opcional)", obrigatorio: false },
];

export const OBRIGATORIAS = CATEGORIAS.filter((c) => c.obrigatorio);

export const TIPOS_ACEITOS = ["application/pdf", "image/jpeg", "image/png"];
export const TAMANHO_MAXIMO = 5 * 1024 * 1024;

export function rotuloCategoria(categoria: string | null | undefined) {
  return CATEGORIAS.find((c) => c.valor === categoria)?.rotulo.replace(" (opcional)", "") ?? "Outro";
}

/** Quantas categorias obrigatórias já têm pelo menos um arquivo. */
export function resumoObrigatorios(documentos: Pick<DocumentoInscricao, "categoria">[]) {
  const enviadas = new Set(documentos.map((d) => d.categoria));
  const faltando = OBRIGATORIAS.filter((c) => !enviadas.has(c.valor));
  return { total: OBRIGATORIAS.length, enviados: OBRIGATORIAS.length - faltando.length, faltando };
}

export function formatarTamanho(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

export function moeda(valor: number) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Máscara por centavos: digitando "264000" vira "2.640,00". */
export function mascararMoeda(texto: string) {
  const digitos = texto.replace(/\D/g, "").replace(/^0+/, "");
  if (!digitos) return "";
  const centavos = digitos.padStart(3, "0");
  const inteiro = centavos.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${inteiro},${centavos.slice(-2)}`;
}

export function moedaParaNumero(texto: string) {
  const n = Number(texto.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function numeroParaMascara(valor: number) {
  return mascararMoeda(String(Math.round(valor * 100)));
}
