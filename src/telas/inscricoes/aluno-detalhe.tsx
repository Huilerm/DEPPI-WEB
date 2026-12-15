"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Icone } from "../../components/ui/Icone";
import { useSessao } from "../../components/layout/SessaoContext";
import {
  buscarMinhasInscricoes,
  enviarDocumentoInscricao,
  removerDocumentoInscricao,
  salvarRendaFamiliar,
  type CategoriaDocumento,
  type MinhaInscricao,
} from "../../lib/api";
import {
  CATEGORIAS,
  TAMANHO_MAXIMO,
  TIPOS_ACEITOS,
  formatarTamanho,
  mascararMoeda,
  moeda,
  moedaParaNumero,
  numeroParaMascara,
  resumoObrigatorios,
  rotuloCategoria,
} from "../../lib/documentos";
import type { StatusInscricao } from "../../types";

const STATUS: Record<StatusInscricao, { rotulo: string; classe: string; icone: string }> = {
  PENDENTE: { rotulo: "Pendente", classe: "bg-[#fff3df] text-[#a45b08]", icone: "schedule" },
  DEFERIDO: { rotulo: "Deferida", classe: "bg-[#eaf7ef] text-[#187747]", icone: "check_circle" },
  INDEFERIDO: { rotulo: "Indeferida", classe: "bg-[#fff0ef] text-[#b42318]", icone: "cancel" },
  CANCELADO: { rotulo: "Cancelada", classe: "bg-trilho text-texto-2", icone: "remove_circle" },
};

function dataHora(valor: string) {
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString("pt-BR")} · ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}
const dataCurta = (valor: string) => {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-BR");
};

export function InscricaoAlunoDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { papel } = useSessao();

  const [inscricao, setInscricao] = useState<MinhaInscricao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [renda, setRenda] = useState("");
  const [pessoas, setPessoas] = useState(1);
  const [salvandoRenda, setSalvandoRenda] = useState(false);
  const [msgRenda, setMsgRenda] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [categoria, setCategoria] = useState<CategoriaDocumento>("RG");
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [msgDoc, setMsgDoc] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (papel !== "ALUNO") router.replace("/inscricoes");
  }, [papel, router]);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const lista = await buscarMinhasInscricoes();
      const atual = lista.find((i) => i.id === id) ?? null;
      if (!atual) throw new Error("Inscrição não encontrada.");
      setInscricao(atual);
      setRenda(atual.rendaFamiliar ? numeroParaMascara(atual.rendaFamiliar.rendaFamiliar) : "");
      setPessoas(atual.rendaFamiliar?.numeroPessoas ?? 1);
      const { faltando } = resumoObrigatorios(atual.documentos);
      if (faltando[0]) setCategoria(faltando[0].valor);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar a inscrição.");
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => { void carregar(); }, [carregar]);

  const editavel = inscricao?.status === "PENDENTE";
  const resumo = useMemo(() => resumoObrigatorios(inscricao?.documentos ?? []), [inscricao]);
  const enviadas = useMemo(() => new Set((inscricao?.documentos ?? []).map((d) => d.categoria)), [inscricao]);
  const rendaNumero = moedaParaNumero(renda);
  const perCapita = pessoas > 0 ? rendaNumero / pessoas : 0;
  const rendaAlterada =
    !inscricao?.rendaFamiliar ||
    Math.abs(inscricao.rendaFamiliar.rendaFamiliar - rendaNumero) > 0.001 ||
    inscricao.rendaFamiliar.numeroPessoas !== pessoas;

  async function salvarRenda() {
    if (!inscricao || salvandoRenda) return;
    if (rendaNumero <= 0) {
      setMsgRenda({ tipo: "erro", texto: "Informe a renda mensal da família." });
      return;
    }
    setSalvandoRenda(true);
    setMsgRenda(null);
    try {
      await salvarRendaFamiliar(inscricao.id, rendaNumero, pessoas);
      setInscricao({ ...inscricao, rendaFamiliar: { rendaFamiliar: rendaNumero, numeroPessoas: pessoas } });
      setMsgRenda({ tipo: "ok", texto: "Renda salva." });
    } catch (e) {
      setMsgRenda({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível salvar a renda." });
    } finally {
      setSalvandoRenda(false);
    }
  }

  async function enviarArquivo(arquivo: File | undefined) {
    if (!arquivo || !inscricao || enviando) return;
    setMsgDoc(null);
    if (!TIPOS_ACEITOS.includes(arquivo.type)) {
      setMsgDoc({ tipo: "erro", texto: "Formato não permitido. Envie PDF, JPG ou PNG." });
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      setMsgDoc({ tipo: "erro", texto: "O arquivo tem mais de 5 MB." });
      return;
    }
    setEnviando(true);
    try {
      const novo = await enviarDocumentoInscricao(inscricao.id, arquivo, categoria);
      const documentos = [...inscricao.documentos, novo];
      setInscricao({ ...inscricao, documentos });
      setMsgDoc({ tipo: "ok", texto: `${arquivo.name} enviado como ${rotuloCategoria(categoria)}.` });
      const { faltando } = resumoObrigatorios(documentos);
      if (faltando[0]) setCategoria(faltando[0].valor);
    } catch (e) {
      setMsgDoc({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível enviar o arquivo." });
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  async function remover(docId: string, nome: string) {
    if (!inscricao || removendo) return;
    if (!window.confirm(`Remover "${nome}"?`)) return;
    setRemovendo(docId);
    setMsgDoc(null);
    try {
      await removerDocumentoInscricao(docId);
      setInscricao({ ...inscricao, documentos: inscricao.documentos.filter((d) => d.id !== docId) });
    } catch (e) {
      setMsgDoc({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível remover o documento." });
    } finally {
      setRemovendo(null);
    }
  }

  if (papel !== "ALUNO") return null;

  if (carregando) {
    return <main className="flex min-h-[320px] items-center justify-center gap-2 text-sm text-texto-2"><Icone nome="progress_activity" className="animate-spin" /> Carregando inscrição…</main>;
  }

  if (erro || !inscricao) {
    return (
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-8 py-7 max-[760px]:px-4">
        <Link href="/inscricoes" className="inline-flex items-center gap-1 text-sm text-texto-2 hover:text-texto"><Icone nome="arrow_back" tamanho={17} /> Minhas inscrições</Link>
        <div role="alert" className="flex items-center gap-2.5 rounded-lg border border-[#f1b8b5] bg-[#fff0ef] px-3.5 py-3 text-[13px] text-[#b42318]">
          <Icone nome="warning" tamanho={18} />{erro ?? "Inscrição não encontrada."}
          <button className="ml-auto underline" onClick={() => { setCarregando(true); void carregar(); }}>Tentar novamente</button>
        </div>
      </main>
    );
  }

  const status = STATUS[inscricao.status];
  const decisao = inscricao.historico.find((h) => h.statusAtual === inscricao.status);
  const cartao = "rounded-xl border border-borda bg-cartao p-5";
  const titulo = "font-titulo text-[15px] font-semibold";

  return (
    <main className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 px-8 py-7 max-[760px]:px-4 max-[760px]:py-5">
      <header>
        <nav className="mb-2 flex items-center gap-1.5 text-[13px] text-texto-3" aria-label="Navegação">
          <Link href="/inscricoes" className="hover:text-texto">Minhas inscrições</Link>
          <Icone nome="chevron_right" tamanho={15} />
          <span className="truncate text-texto">{inscricao.curso.nome}</span>
        </nav>
        <p className="font-mono text-xs text-texto-3">Inscrição #{inscricao.id.slice(0, 8)}</p>
        <h1 className="mt-1 font-titulo text-[28px] font-bold leading-tight tracking-[-0.025em]">{inscricao.curso.nome}</h1>
      </header>

      {!editavel && (
        <div className="flex items-start gap-2.5 rounded-lg border border-borda bg-cartao px-3.5 py-3 text-[13px] text-texto-2">
          <Icone nome="lock" tamanho={17} className="mt-px shrink-0" />
          Esta inscrição não está mais pendente, então documentos e renda ficam somente para consulta.
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 min-[1000px]:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <section className={cartao} aria-labelledby="sec-situacao">
            <h2 id="sec-situacao" className={titulo}>Situação</h2>
            <span className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${status.classe}`}><Icone nome={status.icone} tamanho={14} />{status.rotulo}</span>
            <ol className="mt-5 space-y-4">
              <li className="relative border-l-2 border-[#e9d4c8] pl-4">
                <span className="absolute -left-[5px] top-1 size-2 rounded-full bg-acento" />
                <strong className="block text-[13px]">Inscrição realizada</strong>
                <span className="font-mono text-[11px] text-texto-3">{dataHora(inscricao.data)}</span>
              </li>
              <li className="relative border-l-2 border-dashed border-borda pl-4">
                <span className={`absolute -left-[5px] top-1 size-2 rounded-full ${editavel ? "border border-texto-3 bg-cartao" : "bg-acento"}`} />
                <strong className={`block text-[13px] ${editavel ? "text-texto-2" : ""}`}>Análise do DEPPI</strong>
                <span className="text-xs text-texto-2">
                  {editavel
                    ? resumo.faltando.length > 0 || !inscricao.rendaFamiliar ? "Aguardando documentos e renda" : "Documentos e renda enviados, aguardando análise"
                    : `${status.rotulo} em ${decisao ? dataCurta(decisao.dataModificacao) : "—"}`}
                </span>
                {decisao?.descricao && inscricao.status !== "DEFERIDO" && !editavel && (
                  <p className="mt-2 rounded-md bg-fundo px-2.5 py-2 text-xs text-texto-2"><strong className="text-texto">Motivo:</strong> {decisao.descricao}</p>
                )}
              </li>
            </ol>
          </section>

          <section className={cartao} aria-labelledby="sec-renda">
            <h2 id="sec-renda" className={titulo}>Renda familiar</h2>
            <label className="mt-4 block text-[13px] font-medium" htmlFor="renda">Renda mensal da família</label>
            <div className="mt-1.5 flex h-[42px] items-center gap-2 rounded-lg border border-borda bg-fundo px-3 focus-within:border-link">
              <span className="font-mono text-xs text-texto-3">R$</span>
              <input id="renda" inputMode="numeric" disabled={!editavel} value={renda} placeholder="0,00"
                onChange={(e) => { setRenda(mascararMoeda(e.target.value)); setMsgRenda(null); }}
                className="w-full bg-transparent font-mono text-sm outline-none disabled:opacity-70" />
            </div>
            <span className="mt-4 block text-[13px] font-medium">Pessoas na casa</span>
            <div className="mt-1.5 flex h-[42px] items-center justify-between rounded-lg border border-borda bg-fundo pl-3 pr-1.5">
              <span className="font-mono text-sm">{pessoas}</span>
              <div className="flex gap-1">
                <button type="button" aria-label="Diminuir" disabled={!editavel || pessoas <= 1} onClick={() => { setPessoas((p) => Math.max(1, p - 1)); setMsgRenda(null); }} className="grid size-7 place-items-center rounded-md bg-trilho hover:bg-borda disabled:opacity-40"><Icone nome="remove" tamanho={16} /></button>
                <button type="button" aria-label="Aumentar" disabled={!editavel || pessoas >= 20} onClick={() => { setPessoas((p) => Math.min(20, p + 1)); setMsgRenda(null); }} className="grid size-7 place-items-center rounded-md bg-trilho hover:bg-borda disabled:opacity-40"><Icone nome="add" tamanho={16} /></button>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-trilho px-3.5 py-3">
              <span className="text-[13px] text-texto-2">Renda per capita</span>
              <strong className="font-titulo text-lg">{moeda(perCapita)}</strong>
            </div>
            {msgRenda && <p role={msgRenda.tipo === "erro" ? "alert" : "status"} className={`mt-3 text-[13px] ${msgRenda.tipo === "erro" ? "text-[#b42318]" : "text-[#187747]"}`}>{msgRenda.texto}</p>}
            {editavel && (
              <button type="button" onClick={() => void salvarRenda()} disabled={salvandoRenda || !rendaAlterada}
                className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg border border-borda bg-cartao text-sm font-semibold hover:bg-trilho disabled:cursor-not-allowed disabled:opacity-50">
                {salvandoRenda ? "Salvando…" : "Salvar renda"}
              </button>
            )}
          </section>
        </div>

        <section className={cartao} aria-labelledby="sec-docs">
          <div className="flex items-center justify-between gap-3">
            <h2 id="sec-docs" className={titulo}>Documentos</h2>
            <span className="text-xs text-texto-2">{resumo.enviados} de {resumo.total} obrigatórios</span>
          </div>

          <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {CATEGORIAS.map((c) => {
              const ok = enviadas.has(c.valor);
              return (
                <li key={c.valor} className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-[13px] ${ok ? "border-[#b9e4c9] bg-[#eefaf3] text-[#187747]" : "border-borda bg-cartao"}`}>
                  <Icone nome={ok ? "check_circle" : "radio_button_unchecked"} tamanho={17} className="shrink-0" />{c.rotulo}
                </li>
              );
            })}
          </ul>

          {editavel && (
            <div
              onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => { e.preventDefault(); setArrastando(false); void enviarArquivo(e.dataTransfer.files[0]); }}
              className={`mt-5 flex flex-col items-center rounded-xl border border-dashed px-4 py-8 text-center transition ${arrastando ? "border-acento bg-[#fdf1e8]" : "border-borda bg-fundo"}`}>
              <span className="grid size-11 place-items-center rounded-xl bg-trilho text-acento"><Icone nome={enviando ? "progress_activity" : "upload_file"} className={enviando ? "animate-spin" : ""} tamanho={24} /></span>
              <p className="mt-3 text-sm font-medium">
                {enviando ? "Enviando arquivo…" : <>Arraste o arquivo aqui ou <button type="button" onClick={() => entrada.current?.click()} className="font-semibold text-link hover:underline">escolha no computador</button></>}
              </p>
              <p className="mt-1 text-xs text-texto-3">PDF, JPG ou PNG · até 5 MB</p>
              <label className="mt-4 inline-flex items-center gap-2 text-[13px]">
                <span className="text-texto-2">Categoria:</span>
                <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaDocumento)} disabled={enviando}
                  className="h-9 rounded-lg border border-borda bg-cartao px-2.5 text-[13px] font-medium">
                  {CATEGORIAS.map((c) => <option key={c.valor} value={c.valor}>{c.rotulo}</option>)}
                </select>
              </label>
              <input ref={entrada} type="file" hidden accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => void enviarArquivo(e.target.files?.[0])} />
            </div>
          )}

          {msgDoc && <p role={msgDoc.tipo === "erro" ? "alert" : "status"} className={`mt-3 text-[13px] ${msgDoc.tipo === "erro" ? "text-[#b42318]" : "text-[#187747]"}`}>{msgDoc.texto}</p>}

          {inscricao.documentos.length === 0 ? (
            <p className="mt-5 rounded-lg border border-borda px-4 py-6 text-center text-sm text-texto-2">Nenhum documento enviado ainda.</p>
          ) : (
            <ul className="mt-5 divide-y divide-borda overflow-hidden rounded-xl border border-borda">
              {inscricao.documentos.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <Icone nome={d.tipoMime === "application/pdf" ? "picture_as_pdf" : "image"} tamanho={20} className="shrink-0 text-texto-3" />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{d.nomeOriginal}</span>
                    <span className="text-xs text-texto-3">{rotuloCategoria(d.categoria)}</span>
                  </div>
                  <span className="hidden font-mono text-[12px] text-texto-2 sm:block">{dataCurta(d.criadoEm)}</span>
                  <span className="hidden w-16 text-right font-mono text-[12px] text-texto-2 sm:block">{formatarTamanho(d.tamanho)}</span>
                  <a href={d.caminho} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-md bg-trilho px-3 text-xs font-semibold hover:bg-borda">Abrir</a>
                  {editavel && (
                    <button type="button" aria-label={`Remover ${d.nomeOriginal}`} disabled={removendo === d.id} onClick={() => void remover(d.id, d.nomeOriginal)} className="grid size-8 place-items-center rounded-md text-[#b42318] hover:bg-[#fff0ef] disabled:opacity-50"><Icone nome="delete" tamanho={18} /></button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {editavel && resumo.faltando.length > 0 && (
            <p className="mt-4 text-xs text-texto-2">Faltam: {resumo.faltando.map((c) => c.rotulo).join(", ")}.</p>
          )}
        </section>
      </div>
    </main>
  );
}
