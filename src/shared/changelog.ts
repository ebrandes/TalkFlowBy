import type { Lang } from './i18n'
import { isNewer } from './version'

/** O que mudou em cada versão, mostrado em "Novidades" dentro do app. A mais nova primeiro. */
export interface Release {
  version: string
  date: string
  notes: Record<Lang, string[]>
}

export const CHANGELOG: Release[] = [
  {
    version: '0.7.1',
    date: '2026-12-09',
    notes: {
      pt: [
        'A nota ganha o nome da reunião como está no Teams ou no Google Meet (sem a empresa e o e-mail da conta). Sem nome na janela, continua o assunto escrito pelo resumo.',
        'O nome da reunião vindo do Teams no Windows não quebra mais os acentos (antes “Migração” virava “Migra�ao”).',
        'Aviso por voz mais claro: sem voz em português instalada no sistema, o aviso sai em inglês com a voz inglesa, em vez de uma voz inglesa lendo português.'
      ],
      en: [
        'Notes are named after the meeting as it appears in Teams or Google Meet (without the company and account email). With no name in the window, the summary subject is used.',
        'Meeting names read from Teams on Windows keep their accents (“Migração” used to arrive as “Migra�ao”).',
        'Clearer spoken notice: when the system has no voice in the app language, the notice is spoken in English with an English voice, instead of an English voice reading Portuguese.'
      ]
    }
  },
  {
    version: '0.7.0',
    date: '2026-12-09',
    notes: {
      pt: [
        'GitHub Copilot como opção de resumo: use o Copilot CLI, com o login dele ou com um token salvo nas Configurações.',
        'Escolha o modelo de cada opção de resumo. No Copilot, a lista traz os modelos disponíveis para o seu login e o campo continua livre.',
        'O app avisa por voz: “Sua reunião está sendo gravada” ao começar e “Sua reunião foi encerrada” ao terminar (dá para desligar).',
        'A gravação encerra mais rápido quando a reunião acaba, mesmo com a janela do Teams ou a aba do Meet ainda abertas.',
        'Sincronização entre computadores: dá para conectar com Enter, o aviso diz quando a URL ainda não foi conectada, os erros de login ficaram mais claros e os botões foram reorganizados.',
        'Pronto para anos de reuniões: a lista começa com Hoje, Ontem e Esta semana, os meses antigos ficam recolhidos com a contagem, e a lista e a busca continuam rápidas com milhares de notas.',
        'A barra de tags mostra as mais usadas numa linha; o “+N” abre todas, com campo para procurar.'
      ],
      en: [
        'GitHub Copilot as a summary option: use the Copilot CLI, with its own sign-in or with a token saved in Settings.',
        'Pick the model for each summary option. For Copilot, the list shows the models available to your sign-in, and the field stays free-form.',
        'The app speaks up: “Your meeting is being recorded” when it starts and “Your meeting has ended” when it stops (you can turn it off).',
        'Recording stops sooner when the meeting ends, even with the Teams window or the Meet tab still open.',
        'Sync between computers: connect with Enter, a notice shows when the address was not connected yet, sign-in errors are clearer and the buttons were rearranged.',
        'Ready for years of meetings: the list starts with Today, Yesterday and This week, older months fold up with their count, and the list and search stay fast with thousands of notes.',
        'The tag bar shows your most used tags on one line; “+N” opens all of them, with a box to find one.'
      ]
    }
  },
  {
    version: '0.6.0',
    date: '2026-12-07',
    notes: {
      pt: [
        'Ouça o trecho: passe o mouse numa fala da transcrição e clique em ▶ para ouvir aquele momento da reunião (enquanto o áudio estiver guardado).',
        'O app lembra as vozes: depois que você dá nome a “Outros 1”, a mesma pessoa aparece com o nome dela nas próximas reuniões.',
        'Tags: marque reuniões e notas por projeto ou cliente e filtre a lista e a pergunta ao Claude por tag.',
        'Os próximos passos das reuniões viram tópicos, sem caixinha para marcar, e a aba Pendências saiu.',
        'Mac: chamadas seguidas no Teams ou no Meet viram notas separadas, como no Windows (com a permissão de Gravação de Tela).',
        'Novidades dentro do app, nesta janela.'
      ],
      en: [
        'Play the moment: hover a line of the transcript and click ▶ to hear that part of the meeting (while the audio is kept).',
        'Voices are remembered: once you name “Others 1”, the same person shows up by name in your next meetings.',
        'Tags: tag meetings and notes by project or client, and filter the list and the Claude question by tag.',
        'Next steps from meetings are plain bullet points, with no checkbox, and the To-dos tab is gone.',
        'Mac: back-to-back Teams or Meet calls become separate notes, as on Windows (with the Screen Recording permission).',
        'What’s new inside the app, in this window.'
      ]
    }
  },
  {
    version: '0.5.0',
    date: '2026-12-07',
    notes: {
      pt: [
        'A gravação continua se o microfone mudar, se a janela travar ou se o computador dormir.',
        'O áudio fica guardado por 30 dias depois da nota pronta (dá para mudar nas Configurações).',
        'Histórico da detecção de reuniões nas Configurações.'
      ],
      en: [
        'Recording carries on when the microphone changes, the window crashes or the computer sleeps.',
        'Audio is kept for 30 days after the note is ready (you can change this in Settings).',
        'Meeting detection history in Settings.'
      ]
    }
  },
  {
    version: '0.4.0',
    date: '2026-11-27',
    notes: {
      pt: ['Grava sozinho cada reunião do Teams e do Meet, separa chamadas seguidas e resume de novo quando a internet volta.'],
      en: ['Records every Teams and Meet call on its own, splits back-to-back calls and summarizes again when the internet is back.']
    }
  },
  {
    version: '0.3.1',
    date: '2026-11-27',
    notes: {
      pt: ['Separa as vozes de “Outros” (Outros 1, Outros 2…), no próprio computador.'],
      en: ['Tells the “Others” voices apart (Others 1, Others 2…), on your computer.']
    }
  },
  {
    version: '0.3.0',
    date: '2026-11-27',
    notes: {
      pt: [
        'Pergunte às suas notas (Ctrl+J / ⌘J) e salve a resposta como nota.',
        'Aba de pendências, notas fixadas, nome para “Outros”, desfazer a Lixeira.',
        'Transcrição durante a reunião, sincronização entre computadores por Git.'
      ],
      en: [
        'Ask your notes (Ctrl+J / ⌘J) and save the answer as a note.',
        'To-dos tab, pinned notes, a name for “Others”, undo trash.',
        'Transcription during the meeting, sync between computers through Git.'
      ]
    }
  }
]

/** Versões depois de `seen` até a atual, para mostrar depois de atualizar. */
export function releasesSince(seen: string, current: string): Release[] {
  return CHANGELOG.filter((r) => isNewer(r.version, seen) && !isNewer(r.version, current))
}
