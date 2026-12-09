// Textos em português do Brasil. Mesmo formato do `en.ts`.
import type { Dict } from './en'

export const pt: Dict = {
  months: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  monthsLong: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],

  folders: { meetings: 'Reuniões', notes: 'Notas' },

  rail: {
    pinned: 'Fixadas',
    today: 'Hoje',
    yesterday: 'Ontem',
    thisWeek: 'Esta semana',
    groupCount: (label, n) => `${label}, ${n === 1 ? '1 reunião' : `${n} reuniões`}`,
    newNote: 'Nova nota',
    settings: 'Configurações',
    search: 'Buscar nas notas',
    meetings: 'Reuniões',
    notes: 'Notas',
    range: 'Intervalo listado',
    nothingFound: (q) => `Nada encontrado para “${q}”.`,
    emptyMeetings: 'As reuniões gravadas aparecem aqui, organizadas por mês.',
    emptyNotes: 'Notas soltas ficam aqui.',
    createFirst: 'Criar a primeira'
  },

  bar: {
    eta: (min) => (min <= 1 ? 'falta ~1 min' : `faltam ~${min} min`),
    queued: (n) => (n === 1 ? 'mais 1 na fila' : `mais ${n} na fila`),
    record: 'Gravar',
    starting: 'Iniciando…',
    stop: 'Parar',
    recording: 'Gravando',
    paused: 'Pausado',
    pause: 'Pausar',
    resume: 'Continuar',
    transcribing: 'Transcrevendo',
    voices: 'Separando vozes',
    summarizing: 'Resumindo',
    summarized: 'Resumido',
    recordingOf: (when) => `Gravação ${when}`,
    savedNoSummary: (when) => `Gravação de ${when} salva sem resumo`,
    processingError: 'Algo deu errado ao processar a gravação.',
    missingModel: 'Falta o modelo de transcrição'
  },

  note: {
    renameVoicesFixHint: 'Corrija um nome que o app errou, ou dê nome às vozes que ele não reconheceu.',
    pin: 'Fixar no topo da lista',
    unpin: 'Desafixar',
    renameSpeaker: 'Dar nome a quem falou',
    renameSpeakerTitle: 'Quem é “Outros” nesta reunião?',
    renameSpeakerHint: 'Troca “Outros” por este nome em toda a transcrição.',
    renameSpeakerPlaceholder: 'Nome',
    renameVoicesTitle: 'Quem é cada voz nesta reunião?',
    renameVoicesHint: 'O app separou as vozes de “Outros”. Dê nome às que você reconhecer; as outras ficam como estão.',
    renameSpeakerApply: 'Trocar',
    trashed: (n) => (n === 1 ? 'Nota mandada para a Lixeira' : `${n} notas mandadas para a Lixeira`),
    undo: 'Desfazer',
    restored: 'Restaurada',
    resummarize: 'Gerar resumo de novo',
    resummarizing: 'Resumindo…',
    resummarized: 'Resumo atualizado',
    changedOutside: 'Esta nota mudou fora do TalkFlowBy e foi recarregada.',
    summarized: 'Resumido',
    noSummary: 'Sem resumo',
    openError: 'Não foi possível abrir esta nota. Ela pode ter sido movida ou apagada.',
    reveal: 'Mostrar o arquivo na pasta',
    trash: 'Mover para a Lixeira',
    fileName: 'Nome do arquivo',
    rename: 'Clique para renomear o arquivo',
    share: 'Enviar ou copiar',
    copyNote: 'Copiar nota (Markdown)',
    copyTranscript: 'Copiar transcrição',
    openClaude: 'Abrir no Claude',
    copied: 'Copiado',
    copiedForClaude: 'Nota copiada. Se ela não aparecer no Claude, cole com Ctrl+V ou ⌘V.',
    noTranscript: 'Esta nota não tem transcrição.',
    copyMarkdown: 'Copiar Markdown (Ctrl+Shift+C / ⌘⇧C)',
    copiedMarkdown: 'Markdown da nota copiado'
  },

  find: {
    placeholder: 'Buscar na nota',
    count: (i, n) => `${i} de ${n}`,
    none: 'Nada encontrado',
    prev: 'Anterior (Shift+Enter)',
    next: 'Próximo (Enter)',
    close: 'Fechar (Esc)'
  },

  confirm: {
    trashOne: 'Mover esta nota para a Lixeira?',
    trashMany: (n) => `Mover ${n} notas para a Lixeira?`,
    trashHint: 'Dá para recuperar pela Lixeira do sistema.',
    cancel: 'Cancelar',
    trash: 'Mover para a Lixeira'
  },

  select: {
    start: 'Selecionar notas',
    done: 'Concluir',
    count: (n) => (n === 1 ? '1 selecionada' : `${n} selecionadas`),
    all: 'Selecionar todas',
    none: 'Limpar seleção',
    trash: 'Mover para a Lixeira'
  },

  ask: {
    scopeTag: (tag) => `#${tag}`,
    open: 'Perguntar ao Claude sobre as notas',
    openNote: 'Perguntar ao Claude sobre esta nota',
    title: 'Pergunte às suas notas',
    shortcut: (key) => `${key}+J`,
    scopeNote: 'Esta nota',
    scopeAll: 'Todas as notas',
    placeholder: 'Por exemplo: liste os repositórios conversados nesta conversa',
    submit: 'Perguntar',
    thinking: 'Lendo as notas…',
    copy: 'Copiar resposta (Markdown)',
    copied: 'Resposta copiada',
    saveNote: 'Salvar como nota',
    saved: 'Salva em Notas',
    saveFailed: 'Não foi possível salvar a nota.',
    askedAt: (when) => `Pergunta feita ao TalkFlowBy em ${when}. Os números levam às notas de onde veio a resposta.`,
    sources: 'Fontes',
    noSources: 'A resposta não citou nenhuma nota.',
    partial: (omitted, trimmed) =>
      [omitted ? `${omitted} ${omitted === 1 ? 'nota mais antiga ficou' : 'notas mais antigas ficaram'} de fora` : '', trimmed ? `${trimmed} ${trimmed === 1 ? 'foi' : 'foram'} sem a transcrição` : '']
        .filter(Boolean)
        .join(', ') + ' para caber.',
    failed: 'Não foi possível obter uma resposta.',
    setupHint: 'A pesquisa inteligente usa o mesmo Claude dos resumos: o Claude Code conectado ou uma chave de API nas Configurações.',
    close: 'Fechar',
    examples: {
      note: ['Liste os repositórios conversados nesta conversa', 'Quais tarefas ficaram comigo?', 'Quais decisões foram tomadas, e por quê?'],
      all: ['Quais repositórios apareceram nas minhas reuniões deste mês?', 'Quais são minhas tarefas abertas em todas as reuniões?', 'Quando falamos do orçamento pela última vez?']
    }
  },

  welcome: {
    recordingTitle: 'Gravando a reunião',
    recordingLead: 'Pode seguir na chamada. Quando parar, a transcrição e o resumo aparecem na lista em alguns minutos.',
    idleTitle: 'Nenhuma reunião aberta',
    idleLead: 'Clique em Gravar no topo, ou responda Gravar no aviso que aparece quando você entra no Teams ou no Google Meet.',
    how1: 'Grava a sua voz e o áudio da chamada, sem robô entrando na reunião.',
    how2: 'Transcreve neste computador, separando você dos outros.',
    how3: 'O Claude Haiku organiza em resumo, decisões e próximos passos.',
    notesTitle: 'Nenhuma nota aberta',
    notesLead: 'Escolha uma nota na lista ou comece uma nova. Digite / dentro da nota para inserir títulos, listas e tarefas.',
    newNote: 'Nova nota'
  },

  setup: {
    title: 'Antes da primeira gravação',
    model: 'Modelo de transcrição',
    modelReady: (name) => `${name}, roda neste computador`,
    modelMissing: (mb) => `Arquivo de ${mb} MB, baixado uma vez. A transcrição roda neste computador.`,
    ready: 'Pronto',
    download: 'Baixar',
    microphone: 'Microfone',
    microphoneHint: 'Para gravar a sua voz',
    callAudio: 'Áudio da chamada',
    callAudioHint: 'O macOS chama de “Gravação de Tela e Áudio do Sistema”. Também serve para ler o nome da janela da reunião e separar chamadas seguidas. Nenhuma imagem é gravada.',
    allowed: 'Liberado',
    allow: 'Liberar',
    openSettings: 'Abrir ajustes'
  },

  settings: {
    voices: 'Vozes lembradas',
    voicesHint: 'Quando você dá nome a uma voz numa reunião (“Outros 1” → Ana), o app guarda a impressão da voz neste computador e usa o nome nas próximas reuniões.',
    voicesEmpty: 'Nenhuma voz com nome ainda. Use o botão da pessoa numa nota de reunião.',
    voiceSamples: (n) => (n === 1 ? 'Aprendida em 1 reunião' : `Aprendida em ${n} reuniões`),
    forgetVoice: 'Esquecer',
    about: 'Sobre',
    version: (v) => `TalkFlowBy ${v}`,
    whatsNew: 'Novidades',
    whatsNewHint: 'O que mudou em cada versão.',
    shortcuts: 'Atalhos de teclado',
    shortcutRecord: 'Começar ou parar a gravação (funciona com o app em segundo plano)',
    shortcutCapture: 'Capturar a tela durante a gravação (funciona com o app em segundo plano)',
    shortcutNewNote: 'Nova nota',
    shortcutSettings: 'Configurações',
    shortcutFind: 'Buscar nas notas',
    shortcutFindInNote: 'Procurar na nota aberta',
    shortcutCopyMd: 'Copiar a nota em Markdown',
    shortcutAsk: 'Perguntar ao Claude sobre as notas',
    audioTest: 'Testar áudio',
    audioTestHint: 'Escuta por 5 segundos para conferir se o microfone e o áudio do computador estão chegando. Toque algo e fale umas palavras.',
    audioTestRun: 'Testar',
    audioTestRunning: 'Escutando…',
    audioMic: 'Microfone',
    audioSystem: 'Áudio do computador',
    audioOk: 'Som chegando',
    audioSilent: 'Sem som',
    audioBlocked: 'Não liberado',
    title: 'Configurações',
    close: 'Fechar configurações',
    general: 'Geral',
    appLanguage: 'Idioma do app',
    notes: 'Notas',
    folder: 'Pasta',
    folderHint: 'Pode apontar para o seu vault do Obsidian. As notas já salvas continuam onde estão.',
    open: 'Abrir',
    change: 'Trocar…',
    meetings: 'Reuniões',
    ask: 'Detectar quando entro numa reunião',
    askHint: 'Teams, Zoom e Google Meet no navegador',
    autoRecord: 'Gravar sozinho, sem perguntar',
    autoRecordHint: 'Grava toda reunião do começo ao fim. Saiu de uma e entrou em outra, vira outra nota. Desligado, pergunta antes.',
    muted: 'Não pergunta mais para',
    askAgain: 'Voltar a perguntar',
    liveTranscription: 'Transcrever durante a reunião',
    liveTranscriptionHint: 'A nota fica pronta logo depois do fim. Usa metade do processador enquanto você está na chamada',
    announceRecording: 'Avisar a gravação em voz alta',
    announceRecordingHint: 'Fala "Sua reunião está sendo gravada" ao começar e "Sua reunião foi encerrada" ao terminar, para você sempre saber.',
    keepAudio: 'Guardar o áudio',
    keepAudioHint: 'Permite transcrever a reunião de novo. Cerca de 45 MB por hora de reunião',
    audioNow: 'Apagar quando a nota fica pronta',
    audioDays: (n) => `Por ${n} dias`,
    audioForever: 'Para sempre',
    activity: 'Histórico de detecção',
    activityHint: 'O que o app viu e fez em cada chamada. Ajuda quando uma reunião não foi gravada',
    activityShow: 'Ver',
    activityHide: 'Esconder',
    activityCopy: 'Copiar',
    activityCopied: 'Copiado',
    activityEmpty: 'Nada ainda.',
    separateVoices: 'Separar as vozes de “Outros”',
    separateVoicesHint: 'Cada pessoa vira Outros 1, Outros 2… Roda no computador, sem custo; leva cerca de 1/10 da duração da reunião',
    drawFlows: 'Desenhar o fluxo',
    drawFlowsHint: 'Quando a reunião descreve um processo, um diagrama vai no fim da nota',
    silenceStop: 'Parar depois de silêncio',
    silenceStopHint: 'Encerra a gravação quando ninguém fala por um tempo',
    silenceNever: 'Nunca',
    minutes: (n) => `${n} minutos`,
    checkUpdates: 'Procurar atualizações',
    checkUpdatesHint: 'Procura versão nova no GitHub a cada poucas horas',
    openAtLogin: 'Abrir junto com o computador',
    openAtLoginHint: 'Fica na bandeja, pronto para perguntar',
    transcription: 'Transcrição',
    quality: 'Qualidade da transcrição',
    qualityHint: 'Modelos menores são bem mais rápidos em computadores sem placa de vídeo',
    qualityBest: 'Melhor (574 MB)',
    qualityBalanced: 'Equilibrada, cerca de 4x mais rápida (190 MB)',
    qualityFast: 'Mais rápida, cerca de 6x mais rápida (60 MB)',
    meetingLanguage: 'Idioma das reuniões',
    langPt: 'Português',
    langEn: 'Inglês',
    langEs: 'Espanhol',
    langAuto: 'Detectar sozinho',
    summary: 'Resumo',
    whoSummarizes: 'Quem resume',
    modelHint: 'Claude Haiku por padrão; dá para escolher outro modelo abaixo.',
    providerAuto: 'Assinatura do Claude; chave de API como reserva',
    providerCli: 'Só a assinatura do Claude (Claude Code)',
    providerApi: 'Só a chave de API',
    providerCopilot: 'GitHub Copilot (Copilot CLI)',
    model: 'Modelo',
    modelClaude: 'Modelo do Claude Code',
    modelApi: 'Modelo da API',
    modelCopilot: 'Modelo do Copilot',
    modelEmpty: 'Padrão',
    modelCustomHint: 'Escolha um da lista ou digite outro nome de modelo.',
    modelsLoaded: (n: number) => `${n} modelos disponíveis no seu login. Digite outro nome se precisar.`,
    modelsRefresh: 'Atualizar lista',
    modelsFailed: (reason: string) => `Não deu para listar seus modelos; mostrando os comuns. ${reason}`,
    modelsReasons: { 'no-token': 'nenhum token do GitHub encontrado: salve um abaixo ou entre no GitHub CLI (gh auth login)', unauthorized: 'o token não foi aceito', empty: 'nenhum modelo retornado', offline: 'sem conexão com a internet' } as Record<string, string>,
    copilotToken: 'Token do GitHub para o Copilot',
    copilotTokenSaved: 'Token salvo no cofre do sistema.',
    copilotTokenHint: 'Opcional se você já rodou “copilot login”. Use um token fine-grained com a permissão “Copilot Requests”.',
    apiKey: 'Chave de API da Anthropic',
    keySaved: 'Chave salva no cofre do sistema.',
    keyOptional: 'Opcional se o Claude Code estiver instalado.',
    save: 'Salvar',
    remove: 'Remover',
    sync: 'Sincronizar entre computadores',
    syncRemote: 'Repositório Git privado',
    syncHint: 'Crie um repositório privado vazio (no GitHub, por exemplo) e cole o endereço. O app usa o Git e o login que já estão neste computador. O áudio das gravações nunca sai do computador.',
    syncPlaceholder: 'https://github.com/voce/minhas-notas.git',
    syncConnect: 'Conectar',
    syncUnsaved: 'Ainda não conectado: aperte Enter ou clique em Conectar para começar a sincronizar.',
    syncDisconnect: 'Desligar',
    syncNow: 'Sincronizar agora',
    syncOff: 'Desligada. As notas ficam só neste computador.',
    syncing: 'Sincronizando…',
    syncedAt: (when) => `Sincronizado às ${when}. Sincroniza ao abrir, depois de cada nota e a cada 10 minutos.`,
    syncConflicts: (n) => (n === 1 ? 'Uma nota foi editada em dois computadores: a outra versão foi salva ao lado, marcada "conflito".' : `${n} notas foram editadas em dois computadores: as outras versões foram salvas ao lado, marcadas "conflito".`),
    syncBackup: 'Antes da primeira sincronização, uma cópia completa da pasta foi guardada.',
    openBackup: 'Abrir backup',
    syncErrors: {
      auth: 'O GitHub recusou o login. O app não consegue pedir senha, então entre uma vez com o Git neste computador: rode "git ls-remote <endereço do repositório>" no terminal (Terminal do Mac ou PowerShell), faça o login quando pedir e tente de novo. Use o mesmo endereço colado aqui.',
      'not-found': 'Repositório não encontrado. Confira o endereço e se a conta do GitHub deste computador tem acesso.',
      offline: 'Sem conexão com o repositório agora. Tenta de novo em alguns minutos.',
      'git-missing': 'O Git não está instalado. Instale pelo git-scm.com (no Mac, "xcode-select --install" no terminal) e tente de novo.',
      'other-repo': 'Esta pasta já é um repositório Git de outra coisa, então o app não mexe nela. Escolha outra pasta ou outro repositório.',
      'push-rejected': 'Outro computador enviou mudanças ao mesmo tempo várias vezes. Tenta de novo em instantes.'
    },
    syncFailed: (msg) => `A sincronização falhou: ${msg}`,
    permissions: 'Permissões do Mac'
  },

  recorder: {
    announceStart: 'Sua reunião está sendo gravada',
    announceEnd: 'Sua reunião foi encerrada',
    micOnly: 'Só o seu microfone está sendo gravado. Libere o áudio da chamada nas configurações do sistema.',
    failed: (msg) => `Não foi possível gravar: ${msg}`
  },

  widget: {
    recording: 'Gravando',
    paused: 'Pausado',
    pause: 'Pausar',
    resume: 'Continuar',
    stop: 'Encerrar e salvar',
    move: 'Arraste para mover',
    capture: 'Capturar tela',
    captures: (n) => (n === 1 ? '1 tela capturada' : `${n} telas capturadas`),
    captureFailed: 'Não foi possível capturar a tela.',
    captureNoPermission: 'Não foi possível capturar a tela. Libere "Gravação de Tela e Áudio do Sistema" para o TalkFlowBy nos Ajustes do Sistema.'
  },

  prompt: {
    title: 'Gravar esta reunião?',
    desc: (app) => `Reunião no ${app}. Lembre de avisar os participantes.`,
    close: 'Fechar',
    record: 'Gravar'
  },

  editor: {
    placeholder: 'Escreva aqui, ou digite / para inserir um bloco',
    bold: 'Negrito',
    italic: 'Itálico',
    strike: 'Riscado',
    code: 'Código',
    link: 'Link',
    linkPlaceholder: 'Cole ou digite o endereço',
    text: 'Texto',
    paragraph: 'Parágrafo',
    h1: 'Título grande',
    h2: 'Título médio',
    h3: 'Título pequeno',
    quote: 'Citação',
    divider: 'Divisória',
    lists: 'Listas',
    bullet: 'Lista',
    ordered: 'Lista numerada',
    task: 'Tarefas',
    uploadImage: 'Enviar imagem',
    imageLink: 'ou cole o link de uma imagem',
    imageCaption: 'Adicionar legenda'
  },

  autoStop: {
    lowDisk: (gb) => `Só ${gb} GB livres no disco. Uma gravação longa pode não caber.`,
    meetingEnded: (app) => `Gravação encerrada: a chamada no ${app} terminou. A nota fica pronta em alguns minutos.`,
    silence: (min) => `Gravação encerrada depois de ${min} minutos de silêncio. A nota fica pronta em alguns minutos.`,
    autoStarted: (app, title) => (title ? `Gravando a reunião "${title}" (${app}).` : `Gravando a reunião do ${app}.`),
    switched: (app, title) => (title ? `Nova reunião no ${app}: "${title}". A anterior virou uma nota separada.` : `Nova reunião no ${app}. A anterior virou uma nota separada.`),
    summaryRetried: (n) => (n === 1 ? 'A internet voltou: o resumo que faltava foi gerado.' : `A internet voltou: ${n} resumos que faltavam foram gerados.`),
    recovered: (n) => (n === 1 ? 'Uma gravação interrompida foi recuperada e está sendo processada.' : `${n} gravações interrompidas foram recuperadas e estão sendo processadas.`),
    rendererRecovered: 'A gravação travou e foi retomada. O que foi gravado até aqui já virou nota.',
    startFailed: (app, err) => `Não foi possível gravar a chamada${app ? ` do ${app}` : ''}${err ? `: ${err}` : ''}. Abra o TalkFlowBy e clique em Gravar.`,
    micLost: 'O microfone desconectou. Tentando reconectar; o áudio da chamada continua sendo gravado.',
    micRestored: 'Microfone de volta. A gravação continua.'
  },

  update: {
    available: (v) => `Versão ${v} disponível`,
    ready: (v) => `Versão ${v} pronta`,
    download: 'Baixar',
    restart: 'Reiniciar para atualizar'
  },

  activity: {
    describe: (e) => {
      const what = e.title ? `"${e.title}" (${e.app ?? ''})` : (e.app ?? '')
      switch (e.kind) {
        case 'signals': {
          const mic = e.apps?.length ? `Microfone aberto: ${e.apps.join(', ')}` : 'Microfone livre'
          return e.windows?.length ? `${mic} · janelas: ${e.windows.join(' · ')}` : mic
        }
        case 'call-start': return `Chamada detectada: ${what}${e.reason === 'not-confident' ? ' (perguntando antes de gravar)' : ''}`
        case 'call-end': return `Chamada terminou: ${e.app ?? ''}`
        case 'call-switch': return `Nova chamada: ${what} (anterior: ${e.detail ?? '?'})`
        case 'rec-start': return `Gravação começou (${e.reason === 'auto' ? 'automática' : 'manual'}): ${what}`
        case 'rec-stop': return `Gravação parou depois de ${Math.round((e.seconds ?? 0) / 60)} min: ${what}`
        case 'rec-retry': return `A gravação não começou, tentando de novo (${e.count ?? 1})${e.detail ? `: ${e.detail}` : ''}`
        case 'rec-failed': return `Não foi possível gravar ${what}${e.detail ? `: ${e.detail}` : ''}`
        case 'input': {
          const track = e.detail === 'system' ? 'Áudio da chamada' : 'Microfone'
          return e.reason === 'lost' ? `${track} desconectou` : e.reason === 'restored' ? `${track} reconectou` : `${track} trocado pelo novo aparelho padrão`
        }
        case 'recovered': return e.reason === 'crashed' ? `A janela de gravação caiu (${e.detail ?? ''}) e foi recarregada` : 'A gravação travou e foi retomada'
        case 'suspend': return e.app ? 'Computador suspenso: gravação fechada' : 'Computador suspenso'
        case 'resume': return 'Computador voltou da suspensão'
        case 'audio-pruned': return `Áudio antigo apagado (${e.count ?? 0} gravações)`
      }
    }
  },

  tray: {
    open: 'Abrir TalkFlowBy',
    record: 'Gravar reunião',
    stop: 'Parar gravação',
    quit: 'Sair',
    recordingTip: 'TalkFlowBy — gravando'
  },

  errors: {
    whisper: 'A transcrição falhou. Tente de novo; se continuar, escolha uma qualidade mais leve nas Configurações.',
    ffmpeg: 'Não deu para ler o áudio gravado. O áudio ficou guardado e dá para tentar de novo.',
    summaryTimeout: 'O resumo demorou demais e foi cancelado. Use “Gerar resumo de novo” na nota.',
    noProvider: 'Sem como resumir: instale o Claude Code ou salve uma chave da API da Anthropic nas Configurações.',
    noCopilot: 'O GitHub Copilot CLI não foi encontrado neste computador. Instale (npm install -g @github/copilot) ou escolha outra opção de resumo nas Configurações.',
    copilot: (detail) => `O GitHub Copilot não conseguiu resumir esta reunião: ${detail}`,
    offline: 'Sem internet para resumir. Use “Gerar resumo de novo” na nota quando a conexão voltar.',
    claude: 'O Claude não conseguiu resumir esta reunião. Use “Gerar resumo de novo” na nota.',
    generic: (detail) => `Algo deu errado: ${detail}`,
    summaryNotGenerated: (reason) => `Nota salva sem resumo. ${reason}`
  },

  failed: {
    title: (n) => (n === 1 ? 'Uma gravação não pôde ser processada' : `${n} gravações não puderam ser processadas`),
    lead: 'O áudio está guardado. Tente de novo ou mande para a Lixeira.',
    retry: 'Tentar de novo',
    discard: 'Mandar para a Lixeira',
    when: (date, min) => `${date} · ${min} min`
  },

  main: {
    missingWhisper: 'Transcrição indisponível: falta o Whisper ou o modelo. O áudio ficou guardado.',
    newNote: 'Nova nota',
    untitled: 'Sem título',
    stillInTray: 'O TalkFlowBy continua na bandeja do sistema, pronto para perguntar quando uma reunião começar. Clique com o botão direito no ícone para sair.'
  },

  tags: {
    label: 'Tags',
    filter: 'Filtrar por tag',
    count: (n) => (n === 1 ? '1 nota' : `${n} notas`),
    none: (tag) => `Nenhuma nota com a tag ${tag}.`,
    add: 'Tag',
    addFirst: 'Adicionar tag',
    addHint: 'Marque esta nota por projeto, cliente…',
    placeholder: 'projeto, cliente…',
    remove: (tag) => `Tirar a tag ${tag}`,
    more: (n) => `+${n}`,
    showAll: 'Ver todas as tags',
    less: 'Menos',
    find: 'Procurar tag',
    noMatch: 'Nenhuma tag encontrada.'
  },

  play: {
    line: (label) => `Ouvir a partir de ${label}`,
    player: 'Áudio da reunião',
    close: 'Fechar o player',
    gone: 'O áudio desta reunião não está mais guardado. Dá para guardar por mais tempo nas Configurações.',
    failed: 'Não foi possível tocar este trecho da reunião.'
  },

  whatsNew: {
    title: 'Novidades',
    version: (v) => `Versão ${v}`,
    ok: 'Entendi'
  },

  doc: {
    you: 'Você',
    others: 'Outros',
    keys: { date: 'data', duration: 'duracao', source: 'origem', meeting: 'reuniao' },
    untitled: 'Reunião sem assunto',
    fileSubject: 'Reunião',
    topics: 'Tópicos',
    decisions: 'Decisões',
    nextSteps: 'Próximos passos',
    transcript: 'Transcrição',
    flow: 'Fluxo',
    screen: 'Tela',
    screensFolder: 'telas',
    flowImage: 'Diagrama do fluxo',
    noSummary: 'O resumo não foi gerado. A transcrição completa está abaixo.',
    noSpeech: 'Nenhuma fala foi reconhecida nesta gravação.'
  }
}
