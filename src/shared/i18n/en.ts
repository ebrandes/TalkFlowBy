// English strings. `pt.ts` must have exactly the same shape (checked by the type system).
import type { ActivityEvent } from '../types'

export const en = {
  months: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  monthsLong: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],

  folders: { meetings: 'Meetings', notes: 'Notes' },

  rail: {
    pinned: 'Pinned',
    today: 'Today',
    yesterday: 'Yesterday',
    thisWeek: 'This week',
    groupCount: (label: string, n: number) => `${label}, ${n === 1 ? '1 meeting' : `${n} meetings`}`,
    newNote: 'New note',
    settings: 'Settings',
    search: 'Search notes',
    meetings: 'Meetings',
    notes: 'Notes',
    range: 'Range shown',
    nothingFound: (q: string) => `Nothing found for “${q}”.`,
    emptyMeetings: 'Recorded meetings show up here, filed by month.',
    emptyNotes: 'Loose notes live here.',
    createFirst: 'Create the first one'
  },

  bar: {
    eta: (min: number) => (min <= 1 ? 'about 1 min left' : `about ${min} min left`),
    queued: (n: number) => (n === 1 ? '1 more waiting' : `${n} more waiting`),
    record: 'Record',
    starting: 'Starting…',
    stop: 'Stop',
    recording: 'Recording',
    paused: 'Paused',
    pause: 'Pause',
    resume: 'Resume',
    transcribing: 'Transcribing',
    voices: 'Telling voices apart',
    summarizing: 'Summarizing',
    summarized: 'Summarized',
    recordingOf: (when: string) => `Recording ${when}`,
    savedNoSummary: (when: string) => `Recording from ${when} saved without a summary`,
    processingError: 'Something went wrong while processing the recording.',
    missingModel: 'Transcription model missing'
  },

  note: {
    renameVoicesFixHint: 'Fix a name the app got wrong, or name the voices it did not recognize.',
    pin: 'Pin to the top of the list',
    unpin: 'Unpin',
    renameSpeaker: 'Name the speakers',
    renameSpeakerTitle: 'Who is “Others” in this meeting?',
    renameSpeakerHint: 'Replaces “Others” with this name in the whole transcript.',
    renameSpeakerPlaceholder: 'Name',
    renameVoicesTitle: 'Who is each voice in this meeting?',
    renameVoicesHint: 'The app told the “Others” voices apart. Name the ones you recognize; the rest stay as they are.',
    renameSpeakerApply: 'Replace',
    trashed: (n: number) => (n === 1 ? 'Note moved to the Trash' : `${n} notes moved to the Trash`),
    undo: 'Undo',
    restored: 'Restored',
    resummarize: 'Summarize again',
    resummarizing: 'Summarizing…',
    resummarized: 'Summary updated',
    changedOutside: 'This note changed outside TalkFlowBy and was reloaded.',
    summarized: 'Summarized',
    noSummary: 'No summary',
    openError: 'This note could not be opened. It may have been moved or deleted.',
    reveal: 'Show file in folder',
    trash: 'Move to Trash',
    fileName: 'File name',
    rename: 'Click to rename the file',
    share: 'Send or copy',
    copyNote: 'Copy note (Markdown)',
    copyTranscript: 'Copy transcript',
    openClaude: 'Open in Claude',
    copied: 'Copied to the clipboard',
    copiedForClaude: 'Note copied. If it is not already in Claude, paste it with Ctrl+V or ⌘V.',
    noTranscript: 'This note has no transcript.',
    copyMarkdown: 'Copy Markdown (Ctrl+Shift+C / ⌘⇧C)',
    copiedMarkdown: 'Note Markdown copied'
  },

  find: {
    placeholder: 'Find in note',
    count: (i: number, n: number) => `${i} of ${n}`,
    none: 'No matches',
    prev: 'Previous (Shift+Enter)',
    next: 'Next (Enter)',
    close: 'Close (Esc)'
  },

  confirm: {
    trashOne: 'Move this note to the Trash?',
    trashMany: (n: number) => `Move ${n} notes to the Trash?`,
    trashHint: 'You can restore them from the system Trash.',
    cancel: 'Cancel',
    trash: 'Move to Trash'
  },

  select: {
    start: 'Select notes',
    done: 'Done',
    count: (n: number) => (n === 1 ? '1 selected' : `${n} selected`),
    all: 'Select all',
    none: 'Select none',
    trash: 'Move to Trash'
  },

  ask: {
    scopeTag: (tag: string) => `#${tag}`,
    open: 'Ask Claude about your notes',
    openNote: 'Ask Claude about this note',
    title: 'Ask your notes',
    shortcut: (key: string) => `${key}+J`,
    scopeNote: 'This note',
    scopeAll: 'All notes',
    placeholder: 'For example: list the repositories mentioned in this conversation',
    submit: 'Ask',
    thinking: 'Reading the notes…',
    copy: 'Copy answer (Markdown)',
    copied: 'Answer copied',
    saveNote: 'Save as note',
    saved: 'Saved in Notes',
    saveFailed: 'Could not save the note.',
    askedAt: (when: string) => `Asked TalkFlowBy on ${when}. The numbers link to the notes the answer came from.`,
    sources: 'Sources',
    noSources: 'The answer did not cite any note.',
    partial: (omitted: number, trimmed: number) =>
      [omitted ? `${omitted} older ${omitted === 1 ? 'note was' : 'notes were'} left out` : '', trimmed ? `${trimmed} sent without the transcript` : '']
        .filter(Boolean)
        .join(', ') + ' to fit.',
    failed: 'Could not get an answer.',
    setupHint: 'Smart search uses the same Claude as the summaries: Claude Code signed in, or an API key in Settings.',
    close: 'Close',
    examples: {
      note: ['List the repositories mentioned in this conversation', 'What tasks were assigned to me?', 'Which decisions were made, and why?'],
      all: ['Which repositories came up in my meetings this month?', 'What are my open tasks across all meetings?', 'When did we last talk about the budget?']
    }
  },

  welcome: {
    recordingTitle: 'Recording the meeting',
    recordingLead: 'Carry on with your call. When you stop, the transcript and summary show up in the list within a few minutes.',
    idleTitle: 'No meeting open',
    idleLead: 'Click Record at the top, or answer Record on the prompt that appears when you join Teams or Google Meet.',
    how1: 'Records your voice and the call audio, with no bot joining the meeting.',
    how2: 'Transcribes on this computer, keeping you apart from the others.',
    how3: 'Claude Haiku organizes it into a summary, decisions and next steps.',
    notesTitle: 'No note open',
    notesLead: 'Pick a note from the list or start a new one. Type / inside a note to add headings, lists and to-dos.',
    newNote: 'New note'
  },

  setup: {
    title: 'Before your first recording',
    model: 'Transcription model',
    modelReady: (name: string) => `${name}, runs on this computer`,
    modelMissing: (mb: number) => `A ${mb} MB file, downloaded once. Transcription runs on this computer.`,
    ready: 'Ready',
    download: 'Download',
    microphone: 'Microphone',
    microphoneHint: 'To record your voice',
    callAudio: 'Call audio',
    callAudioHint: 'macOS calls it “Screen & System Audio Recording”. It also lets the app read the meeting window name to keep back-to-back calls apart. No image is recorded.',
    allowed: 'Allowed',
    allow: 'Allow',
    openSettings: 'Open settings'
  },

  settings: {
    voices: 'Remembered voices',
    voicesHint: 'When you name a voice in a meeting (“Others 1” → Ana), the app keeps a voiceprint on this computer and uses the name in your next meetings.',
    voicesEmpty: 'No voice named yet. Use the person button on a meeting note.',
    voiceSamples: (n: number) => (n === 1 ? 'Learned from 1 meeting' : `Learned from ${n} meetings`),
    forgetVoice: 'Forget',
    about: 'About',
    version: (v: string) => `TalkFlowBy ${v}`,
    whatsNew: 'What’s new',
    whatsNewHint: 'What changed in each version.',
    shortcuts: 'Keyboard shortcuts',
    shortcutRecord: 'Start or stop recording (works with the app in the background)',
    shortcutCapture: 'Capture the screen while recording (works with the app in the background)',
    shortcutNewNote: 'New note',
    shortcutSettings: 'Settings',
    shortcutFind: 'Search notes',
    shortcutFindInNote: 'Find in the open note',
    shortcutCopyMd: 'Copy the note as Markdown',
    shortcutAsk: 'Ask Claude about your notes',
    audioTest: 'Test audio',
    audioTestHint: 'Listens for 5 seconds to check that the microphone and the computer audio arrive. Play something and say a few words.',
    audioTestRun: 'Test',
    audioTestRunning: 'Listening…',
    audioMic: 'Microphone',
    audioSystem: 'Computer audio',
    audioOk: 'Sound arriving',
    audioSilent: 'No sound',
    audioBlocked: 'Not allowed',
    title: 'Settings',
    close: 'Close settings',
    general: 'General',
    appLanguage: 'App language',
    notes: 'Notes',
    folder: 'Folder',
    folderHint: 'Point it at your Obsidian vault if you like. Notes already saved stay where they are.',
    open: 'Open',
    change: 'Change…',
    meetings: 'Meetings',
    ask: 'Notice when I join a meeting',
    askHint: 'Teams, Zoom and Google Meet in the browser',
    autoRecord: 'Record on its own, without asking',
    autoRecordHint: 'Records every meeting from start to end. Leave one and join another, and it becomes a new note. Off: asks first.',
    muted: 'No longer asks for',
    askAgain: 'Ask again',
    liveTranscription: 'Transcribe during the meeting',
    liveTranscriptionHint: 'The note is ready right after the call ends. Uses half the processor while you are in the call',
    announceRecording: 'Announce the recording out loud',
    announceRecordingHint: 'Says "Your meeting is being recorded" when it starts and "Your meeting has ended" when it stops, so you always know.',
    keepAudio: 'Keep the audio',
    keepAudioHint: 'Lets you transcribe a meeting again. About 45 MB per hour of meeting',
    audioNow: 'Delete when the note is ready',
    audioDays: (n: number) => `For ${n} days`,
    audioForever: 'Forever',
    activity: 'Detection history',
    activityHint: 'What the app saw and did with each call. Useful when a meeting was not recorded',
    activityShow: 'Show',
    activityHide: 'Hide',
    activityCopy: 'Copy',
    activityCopied: 'Copied',
    activityEmpty: 'Nothing yet.',
    separateVoices: 'Tell “Others” voices apart',
    separateVoicesHint: 'Each person becomes Others 1, Others 2… Runs on this computer at no cost; takes about 1/10 of the meeting length',
    drawFlows: 'Draw the workflow',
    drawFlowsHint: 'When the meeting describes a process, a diagram goes at the end of the note',
    silenceStop: 'Stop after silence',
    silenceStopHint: 'Ends the recording when nobody has spoken for a while',
    silenceNever: 'Never',
    minutes: (n: number) => `${n} minutes`,
    checkUpdates: 'Check for updates',
    checkUpdatesHint: 'Looks for new versions on GitHub every few hours',
    openAtLogin: 'Open at login',
    openAtLoginHint: 'Stays in the tray, ready to ask',
    transcription: 'Transcription',
    quality: 'Transcription quality',
    qualityHint: 'Smaller models are much faster on computers without a graphics card',
    qualityBest: 'Best (574 MB)',
    qualityBalanced: 'Balanced, about 4x faster (190 MB)',
    qualityFast: 'Fastest, about 6x faster (60 MB)',
    meetingLanguage: 'Meeting language',
    langPt: 'Portuguese',
    langEn: 'English',
    langEs: 'Spanish',
    langAuto: 'Detect automatically',
    summary: 'Summary',
    whoSummarizes: 'Who writes the summary',
    modelHint: 'Claude Haiku by default; you can pick another model below.',
    providerAuto: 'Claude subscription, with the API key as backup',
    providerCli: 'Claude subscription only (Claude Code)',
    providerApi: 'API key only',
    providerCopilot: 'GitHub Copilot (Copilot CLI)',
    model: 'Model',
    modelClaude: 'Claude Code model',
    modelApi: 'API model',
    modelCopilot: 'Copilot model',
    modelEmpty: 'Default',
    modelCustomHint: 'Pick one or type another model name.',
    modelsLoaded: (n: number) => `${n} models available to your login. Type another name if needed.`,
    modelsRefresh: 'Refresh list',
    modelsFailed: (reason: string) => `Could not list your models; showing common ones. ${reason}`,
    modelsReasons: { 'no-token': 'no GitHub token found: save one below or sign in to the GitHub CLI (gh auth login)', unauthorized: 'the token was not accepted', empty: 'no models returned', offline: 'no internet connection' } as Record<string, string>,
    copilotToken: 'GitHub token for Copilot',
    copilotTokenSaved: 'Token saved in the system keychain.',
    copilotTokenHint: 'Optional if you already ran “copilot login”. Use a fine-grained token with the “Copilot Requests” permission.',
    apiKey: 'Anthropic API key',
    keySaved: 'Key saved in the system keychain.',
    keyOptional: 'Optional if Claude Code is installed.',
    save: 'Save',
    remove: 'Remove',
    sync: 'Sync between computers',
    syncRemote: 'Private Git repository',
    syncHint: 'Create an empty private repository (on GitHub, for example) and paste its address. The app uses the Git and the sign-in already on this computer. Recording audio never leaves the computer.',
    syncPlaceholder: 'https://github.com/you/my-notes.git',
    syncConnect: 'Connect',
    syncUnsaved: 'Not connected yet: press Enter or click Connect to start syncing.',
    syncDisconnect: 'Turn off',
    syncNow: 'Sync now',
    syncOff: 'Off. Your notes stay only on this computer.',
    syncing: 'Syncing…',
    syncedAt: (when: string) => `Synced at ${when}. Syncs on open, after each note and every 10 minutes.`,
    syncConflicts: (n: number) => (n === 1 ? 'One note was edited on two computers: the other version was saved next to it, marked "conflict".' : `${n} notes were edited on two computers: the other versions were saved next to them, marked "conflict".`),
    syncBackup: 'Before the first sync, a full copy of the folder was saved.',
    openBackup: 'Open backup',
    syncErrors: {
      auth: 'GitHub refused the sign-in. The app cannot ask for a password, so sign in once with Git on this computer: run "git ls-remote <repository address>" in the terminal (macOS Terminal or PowerShell), sign in when asked, and try again. Use the same address pasted here.',
      'not-found': 'Repository not found. Check the address and that this computer\'s GitHub account has access.',
      offline: 'No connection to the repository right now. It will try again in a few minutes.',
      'git-missing': 'Git is not installed. Install it from git-scm.com (on a Mac, "xcode-select --install" in the terminal) and try again.',
      'other-repo': 'This folder is already a Git repository for something else, so the app leaves it alone. Choose another folder or another repository.',
      'push-rejected': 'Another computer kept sending changes at the same time. It will try again shortly.'
    } as Record<string, string>,
    syncFailed: (msg: string) => `Sync failed: ${msg}`,
    permissions: 'Mac permissions'
  },

  recorder: {
    announceStart: 'Your meeting is being recorded',
    announceEnd: 'Your meeting has ended',
    micOnly: 'Only your microphone is being recorded. Allow call audio in your system settings.',
    failed: (msg: string) => `Could not record: ${msg}`
  },

  widget: {
    recording: 'Recording',
    paused: 'Paused',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop and save',
    move: 'Drag to move',
    capture: 'Capture screen',
    captures: (n: number) => (n === 1 ? '1 screen captured' : `${n} screens captured`),
    captureFailed: 'Could not capture the screen.',
    captureNoPermission: 'Could not capture the screen. Allow Screen & System Audio Recording for TalkFlowBy in System Settings.'
  },

  prompt: {
    title: 'Record this meeting?',
    desc: (app: string) => `Meeting in ${app}. Remember to tell everyone.`,
    close: 'Close',
    record: 'Record'
  },

  editor: {
    placeholder: 'Write here, or type / to add a block',
    bold: 'Bold',
    italic: 'Italic',
    strike: 'Strikethrough',
    code: 'Code',
    link: 'Link',
    linkPlaceholder: 'Paste or type a link',
    text: 'Text',
    paragraph: 'Paragraph',
    h1: 'Large heading',
    h2: 'Medium heading',
    h3: 'Small heading',
    quote: 'Quote',
    divider: 'Divider',
    lists: 'Lists',
    bullet: 'Bulleted list',
    ordered: 'Numbered list',
    task: 'To-do list',
    uploadImage: 'Upload image',
    imageLink: 'or paste an image link',
    imageCaption: 'Add a caption'
  },

  autoStop: {
    lowDisk: (gb: string) => `Only ${gb} GB free on disk. A long recording may not fit.`,
    meetingEnded: (app: string) => `Recording stopped: the ${app} call ended. Your note will be ready in a few minutes.`,
    silence: (min: number) => `Recording stopped after ${min} minutes of silence. Your note will be ready in a few minutes.`,
    autoStarted: (app: string, title?: string) => (title ? `Recording the meeting "${title}" (${app}).` : `Recording the ${app} meeting.`),
    switched: (app: string, title?: string) => (title ? `New meeting in ${app}: "${title}". The previous one became a separate note.` : `New meeting in ${app}. The previous one became a separate note.`),
    summaryRetried: (n: number) => (n === 1 ? 'Back online: the missing summary was generated.' : `Back online: ${n} missing summaries were generated.`),
    recovered: (n: number) => (n === 1 ? 'An interrupted recording was recovered and is being processed.' : `${n} interrupted recordings were recovered and are being processed.`),
    rendererRecovered: 'The recording got stuck and was restarted. What was recorded so far became a note.',
    startFailed: (app: string, err: string | null) =>
      `Could not record the ${app || 'meeting'} call${err ? `: ${err}` : ''}. Open TalkFlowBy and press Record.`,
    micLost: 'The microphone disconnected. Trying to reconnect; the call audio is still being recorded.',
    micRestored: 'Microphone back. Recording continues.'
  },

  update: {
    available: (v: string) => `Version ${v} is available`,
    ready: (v: string) => `Version ${v} is ready`,
    download: 'Download',
    restart: 'Restart to update'
  },

  /** Linhas do histórico de detecção. */
  activity: {
    describe: (e: ActivityEvent): string => {
      const what = e.title ? `"${e.title}" (${e.app ?? ''})` : (e.app ?? '')
      switch (e.kind) {
        case 'signals': {
          const mic = e.apps?.length ? `Microphone open: ${e.apps.join(', ')}` : 'Microphone free'
          return e.windows?.length ? `${mic} · windows: ${e.windows.join(' · ')}` : mic
        }
        case 'call-start': return `Call detected: ${what}${e.reason === 'not-confident' ? ' (asking before recording)' : ''}`
        case 'call-end': return `Call ended: ${e.app ?? ''}`
        case 'call-switch': return `New call: ${what} (previous: ${e.detail ?? '?'})`
        case 'rec-start': return `Recording started (${e.reason === 'auto' ? 'automatic' : 'manual'}): ${what}`
        case 'rec-stop': return `Recording stopped after ${Math.round((e.seconds ?? 0) / 60)} min: ${what}`
        case 'rec-retry': return `Recording did not start, trying again (${e.count ?? 1})${e.detail ? `: ${e.detail}` : ''}`
        case 'rec-failed': return `Could not record ${what}${e.detail ? `: ${e.detail}` : ''}`
        case 'input': {
          const track = e.detail === 'system' ? 'Call audio' : 'Microphone'
          return e.reason === 'lost' ? `${track} disconnected` : e.reason === 'restored' ? `${track} reconnected` : `${track} switched to the new default device`
        }
        case 'recovered': return e.reason === 'crashed' ? `The recording window crashed (${e.detail ?? ''}) and was reloaded` : 'The recording got stuck and was restarted'
        case 'suspend': return e.app ? 'Computer went to sleep: recording closed' : 'Computer went to sleep'
        case 'resume': return 'Computer woke up'
        case 'audio-pruned': return `Old audio deleted (${e.count ?? 0} recordings)`
      }
    }
  },

  tray: {
    open: 'Open TalkFlowBy',
    record: 'Record meeting',
    stop: 'Stop recording',
    quit: 'Quit',
    recordingTip: 'TalkFlowBy — recording'
  },

  errors: {
    whisper: 'Transcription failed. Try again; if it keeps failing, pick a lighter quality in Settings.',
    ffmpeg: 'Could not read the recorded audio. The audio was kept and can be retried.',
    summaryTimeout: 'The summary took too long and was cancelled. Use “Summarize again” on the note.',
    noProvider: 'No way to summarize: install Claude Code or save an Anthropic API key in Settings.',
    noCopilot: 'GitHub Copilot CLI was not found on this computer. Install it (npm install -g @github/copilot) or pick another summary option in Settings.',
    copilot: (detail: string) => `GitHub Copilot could not summarize this meeting: ${detail}`,
    offline: 'No internet connection to summarize. Use “Summarize again” on the note when you are back online.',
    claude: 'Claude could not summarize this meeting. Use “Summarize again” on the note.',
    generic: (detail: string) => `Something went wrong: ${detail}`,
    summaryNotGenerated: (reason: string) => `Note saved without a summary. ${reason}`
  },

  failed: {
    title: (n: number) => (n === 1 ? 'One recording could not be processed' : `${n} recordings could not be processed`),
    lead: 'The audio is safe. Try again, or move it to the Trash.',
    retry: 'Try again',
    discard: 'Move to Trash',
    when: (date: string, min: number) => `${date} · ${min} min`
  },

  main: {
    missingWhisper: 'Transcription unavailable: Whisper or the model is missing. The audio was kept.',
    newNote: 'New note',
    untitled: 'Untitled',
    stillInTray: 'TalkFlowBy keeps running in the system tray, ready to ask when a meeting starts. Right-click the tray icon to quit.'
  },

  tags: {
    label: 'Tags',
    filter: 'Filter by tag',
    count: (n: number) => (n === 1 ? '1 note' : `${n} notes`),
    none: (tag: string) => `No note with the tag ${tag}.`,
    add: 'Tag',
    addFirst: 'Add tag',
    addHint: 'Tag this note by project, client…',
    placeholder: 'project, client…',
    remove: (tag: string) => `Remove the tag ${tag}`,
    more: (n: number) => `+${n}`,
    showAll: 'Show all tags',
    less: 'Less',
    find: 'Find a tag',
    noMatch: 'No tag found.'
  },

  play: {
    line: (label: string) => `Play from ${label}`,
    player: 'Meeting audio',
    close: 'Close player',
    gone: 'The audio of this meeting is no longer kept. You can keep it longer in Settings.',
    failed: 'Could not play this part of the meeting.'
  },

  whatsNew: {
    title: 'What’s new',
    version: (v: string) => `Version ${v}`,
    ok: 'Got it'
  },

  doc: {
    you: 'You',
    others: 'Others',
    keys: { date: 'date', duration: 'duration', source: 'source', meeting: 'meeting' },
    untitled: 'Meeting without a subject',
    fileSubject: 'Meeting',
    topics: 'Topics',
    decisions: 'Decisions',
    nextSteps: 'Next steps',
    transcript: 'Transcript',
    flow: 'Workflow',
    flowImage: 'Workflow diagram',
    screen: 'Screen',
    screensFolder: 'screens',
    noSummary: 'The summary was not generated. The full transcript is below.',
    noSpeech: 'No speech was recognized in this recording.'
  }
}

export type Dict = typeof en
