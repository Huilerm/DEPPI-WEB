"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Curso, Instituicao } from "../../types";
import { atualizarCurso, buscarUrlCapa, criarCurso, enviarCapa } from "../../services/cursosService";
import { buscarInstituicoes } from "../../services/instituicoesService";
import { Icone } from "../../components/ui/Icone";
import { dataParaApi, horaParaApi, hora } from "./util";
import {
  AVISO, AVISO_ERRO, BTN, BTN_PRIM, CAMPO_INPUT, CAMPO_LABEL, CAMPO_SELECT, CAPA_FUNDO, LAYOUT2, PAINEL, PAINEL_TITULO, PAGINA, TOPO,
} from "../../components/ui/estilos";

const CAPA_ENVIO_ATIVO = true;

export function FormularioCurso({ curso }: { curso?: Curso }) {
  const router = useRouter();
  const editando = !!curso;
  const [insts, setInsts] = useState<Instituicao[] | null>(null);
  const [listaFalhou, setListaFalhou] = useState(false);
  const [f, setF] = useState({
    nome: curso?.nome ?? "",
    fkInstituicao: curso?.Instituicao?.id ?? "",
    carga: String(curso?.carga_horaria ?? ""),
    vagas: String(curso?.vagas ?? ""),
    inicio: curso?.dataInicio.slice(0, 10) ?? "",
    fim: curso?.dataFim.slice(0, 10) ?? "",
    hIni: curso ? hora(curso.horarioInicio) : "",
    hFim: curso ? hora(curso.horarioFim) : "",
  });
  const [capa, setCapa] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const inputArq = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const [capaAtual, setCapaAtual] = useState<string | null>(null);
  const previa = useMemo(() => (capa ? URL.createObjectURL(capa) : capaAtual), [capa, capaAtual]);
  const iniciais = (curso?.nome ?? f.nome).trim().slice(0, 2).toUpperCase();

  useEffect(() => {
    if (!curso) return;
    buscarUrlCapa(curso.id).then(setCapaAtual).catch(() => setCapaAtual(null));
  }, [curso]);

  useEffect(() => {
    if (editando) return;
    buscarInstituicoes().then(setInsts).catch(() => setListaFalhou(true));
  }, [editando]);

  const erroData = f.inicio && f.fim && f.fim < f.inicio
    ? "A data de fim deve ser igual ou posterior à de início." : null;

  function escolherArquivo(a?: File) {
    if (!a) return;
    if (!["image/jpeg", "image/png"].includes(a.type) || a.size > 5 * 1024 * 1024) {
      setErro("A capa deve ser JPG ou PNG de até 5 MB.");
      return;
    }
    setErro(null);
    setCapa(a);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (erroData) return;
    setSalvando(true);
    setErro(null);
    try {
      const corpo = {
        nome: f.nome.trim(),
        carga_horaria: Number(f.carga),
        vagas: Number(f.vagas),
        dataInicio: dataParaApi(f.inicio),
        dataFim: dataParaApi(f.fim),
        horarioInicio: horaParaApi(f.hIni),
        horarioFim: horaParaApi(f.hFim),
      };
      const salvo = editando
        ? await atualizarCurso(curso!.id, corpo)
        : await criarCurso({ ...corpo, fkInstituicao: f.fkInstituicao });
      if (capa) await enviarCapa(salvo.id ?? curso!.id, capa);
      router.push(`/cursos/${salvo.id ?? curso!.id}`);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar o curso.");
      setSalvando(false);
    }
  }

  return (
    <form className={PAGINA} onSubmit={enviar}>
      <div className={TOPO}>
        <div>
          <h1>{editando ? "Editar curso" : "Novo curso"}</h1>
          {editando ? <p>{curso!.nome}</p> : <p>O curso é criado com status “Em análise”.</p>}
        </div>
      </div>

      <div className={LAYOUT2}>
        <div className={PAINEL}>
          <h2 className={PAINEL_TITULO}>Informações</h2>
          <div className="grid grid-cols-1 gap-4 min-[901px]:grid-cols-2">
            <div className="col-span-full">
              <label className={CAMPO_LABEL}>Nome do curso</label>
              <input className={CAMPO_INPUT} required value={f.nome} onChange={(e) => set("nome", e.target.value)} />
            </div>

            <div className="col-span-full">
              <label className={CAMPO_LABEL}>Instituição</label>
              {editando ? (
                <select className={CAMPO_SELECT} disabled value={curso!.Instituicao.id}>
                  <option value={curso!.Instituicao.id}>
                    {curso!.Instituicao.nome} · {curso!.Instituicao.campus}
                  </option>
                </select>
              ) : insts && !listaFalhou ? (
                <select className={CAMPO_SELECT} required value={f.fkInstituicao} onChange={(e) => set("fkInstituicao", e.target.value)}>
                  <option value="">Selecione…</option>
                  {insts.map((i) => (
                    <option key={i.id} value={i.id}>{i.nome} · {i.campus}</option>
                  ))}
                </select>
              ) : (
                <input className={CAMPO_INPUT} required placeholder={listaFalhou ? "ID da instituição" : "Carregando…"}
                  disabled={!listaFalhou} value={f.fkInstituicao}
                  onChange={(e) => set("fkInstituicao", e.target.value)} />
              )}
            </div>

            <div><label className={CAMPO_LABEL}>Carga horária (horas)</label>
              <input className={CAMPO_INPUT} required type="number" min={1} value={f.carga} onChange={(e) => set("carga", e.target.value)} /></div>
            <div><label className={CAMPO_LABEL}>Vagas</label>
              <input className={CAMPO_INPUT} required type="number" min={1} value={f.vagas} onChange={(e) => set("vagas", e.target.value)} /></div>

            <div><label className={CAMPO_LABEL}>Data de início</label>
              <input className={CAMPO_INPUT} required type="date" value={f.inicio} onChange={(e) => set("inicio", e.target.value)} /></div>
            <div><label className={CAMPO_LABEL}>Data de fim</label>
              <input
                className={`${CAMPO_INPUT} ${erroData ? "border-[#b42318]!" : ""}`}
                required type="date" value={f.fim} onChange={(e) => set("fim", e.target.value)}
              />
              {erroData && <div className="mt-[5px] text-xs text-[#b42318]">{erroData}</div>}</div>

            <div><label className={CAMPO_LABEL}>Horário de início</label>
              <input className={CAMPO_INPUT} required type="time" value={f.hIni} onChange={(e) => set("hIni", e.target.value)} /></div>
            <div><label className={CAMPO_LABEL}>Horário de fim</label>
              <input className={CAMPO_INPUT} required type="time" value={f.hFim} onChange={(e) => set("hFim", e.target.value)} /></div>
          </div>
        </div>

        <div className={PAINEL}>
          <h2 className={PAINEL_TITULO}>Capa</h2>

          <div className={`${CAPA_FUNDO} h-[190px] rounded-[10px] border border-borda p-3`}>
            {previa ? (
              <img className="absolute inset-0 z-0 size-full object-cover" src={previa} alt="Capa do curso" />
            ) : (
              <b className="relative z-[1] font-titulo text-5xl font-bold text-texto-3 opacity-60">{iniciais}</b>
            )}
          </div>

          {capa && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-borda bg-fundo px-3 py-2.5 text-[13px]">
              <Icone nome="image" tamanho={18} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{capa.name}</div>
                <small className="font-mono text-xs text-texto-2">
                  {(capa.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB · pronta para envio
                </small>
              </div>
              <button type="button" className="cursor-pointer text-texto-2" onClick={() => setCapa(null)} aria-label="Remover imagem">
                <Icone nome="close" tamanho={18} />
              </button>
            </div>
          )}

          <button type="button" className={`${BTN} mt-3 w-full`} disabled={!CAPA_ENVIO_ATIVO}
            onClick={() => inputArq.current?.click()}>
            <Icone nome="image" tamanho={16} /> {capa || capaAtual ? "Trocar imagem" : "Escolher imagem"}
          </button>
          <input ref={inputArq} type="file" accept="image/png,image/jpeg" hidden
            onChange={(e) => escolherArquivo(e.target.files?.[0])} />

          {!CAPA_ENVIO_ATIVO && (
            <div className={`${AVISO} mt-3`}>
              <Icone nome="warning" tamanho={16} />
              <span><b>P5</b> · Envio de capa desativado até a correção do armazenamento.</span>
            </div>
          )}
          <p className="mt-3 text-xs text-texto-2">JPG ou PNG · até 5 MB. Sem capa, o curso mostra as iniciais do nome.</p>
        </div>
      </div>

      <div className="flex justify-end gap-2.5">
        <button type="button" className={BTN} onClick={() => router.back()}>Cancelar</button>
        <button className={BTN_PRIM} disabled={salvando || !!erroData}>
          {salvando ? "Salvando…" : editando
            ? <><Icone nome="check" tamanho={16} /> Salvar alterações</>
            : "+ Criar curso"}
        </button>
      </div>
    </form>
  );
}