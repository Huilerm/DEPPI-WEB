import type { Cargo } from "../../types";

export interface ItemMenu {
  rotulo: string;
  icone: string;
  caminho: string;
}

const ITENS = {
  inicio: { rotulo: "Início", icone: "home", caminho: "/inicio" },
  cursos: { rotulo: "Cursos", icone: "school", caminho: "/cursos" },
  instituicoes: { rotulo: "Instituições", icone: "apartment", caminho: "/instituicoes" },
  usuarios: { rotulo: "Usuários", icone: "group", caminho: "/usuarios" },
  relatorios: { rotulo: "Relatórios", icone: "bar_chart", caminho: "/relatorios" },
  perfil: { rotulo: "Perfil", icone: "person", caminho: "/perfil" },
  inscricoes: { rotulo: "Inscrições", icone: "fact_check", caminho: "/inscricoes" },
  minhasInscricoes: { rotulo: "Minhas inscrições", icone: "assignment", caminho: "/inscricoes" },
  professores: { rotulo: "Professores", icone: "badge", caminho: "/professores" },
} satisfies Record<string, ItemMenu>;

const MENU: Record<Cargo, (keyof typeof ITENS)[]> = {
  ALUNO: ["inicio", "cursos", "minhasInscricoes", "perfil"],
  PROFESSOR: ["inicio", "cursos", "perfil"],
  DEPPI: ["inicio", "cursos", "inscricoes", "professores", "perfil"],
  ADMIN: ["inicio", "cursos", "instituicoes", "usuarios", "relatorios", "perfil"],
};

export function menuDoPapel(papel: Cargo): ItemMenu[] {
  return MENU[papel].map((chave) => ITENS[chave]);
}