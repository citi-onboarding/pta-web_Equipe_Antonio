import type { IconName } from "@/shared/ui/icon";

import type { navigation } from "../navigation";

type NavigationPath = (typeof navigation)[keyof typeof navigation]["path"];

export const navigationIcon: Record<NavigationPath, IconName> = {
  "/clientes": "people",
  "/pedidos": "cart",
  "/triagem": "inbox",
  "/documentos-encaminhados": "send",
  "/painel": "chart",
  "/metricas": "monitor",
  "/clientes-em-risco": "pulse",
  "/clientes-em-atraso": "clock",
  "/contratos": "contract",
  "/fila-do-financeiro": "banknote",
  "/usuarios": "person-add",
  "/carga-do-historico": "upload",
  "/sincronizacao": "sync",
};
