// Log de rede para depurar conexão (lobby, PeerJS/WebRTC e relay LAN).
// Sempre guarda os últimos eventos na memória; com ?debug=net na URL mostra um painel na tela
// com botões para copiar/baixar. No `pnpm dev` também escreve no console.
// No console do navegador: fulanovNetLog() devolve o texto completo.

interface Entry {
  t: number;
  cat: string;
  msg: string;
}

export const NET_DEBUG = new URLSearchParams(location.search).get('debug') === 'net';
const TO_CONSOLE = NET_DEBUG || import.meta.env.DEV;
const MAX_ENTRIES = 600;

const entries: Entry[] = [];
const t0 = performance.now();
let panelText: HTMLPreElement | null = null;
let renderQueued = false;

const format = (e: Entry) => `${(e.t / 1000).toFixed(2).padStart(7)}s  ${e.cat.padEnd(6)} ${e.msg}`;

export function netLog(cat: string, msg: string) {
  const entry = { t: performance.now() - t0, cat, msg };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.shift();
  if (TO_CONSOLE) console.debug(`[rede] ${format(entry)}`);
  if (panelText && !renderQueued) {
    renderQueued = true;
    requestAnimationFrame(renderPanel);
  }
}

export function netLogText() {
  const header = [
    'Super Fulanov — log de rede',
    `data: ${new Date().toISOString()}`,
    `página: ${location.href}`,
    `navegador: ${navigator.userAgent}`,
    '',
  ];
  return [...header, ...entries.map(format)].join('\n');
}

/** Esconde parte do IP (o log pode ser colado em chats): 192.168.0.12 → 192.168.x.x */
export function maskAddress(addr: string) {
  if (addr.endsWith('.local')) return 'mdns.local';
  const v4 = addr.split('.');
  if (v4.length === 4) return `${v4[0]}.${v4[1]}.x.x`;
  if (addr.includes(':')) return `${addr.split(':').slice(0, 2).join(':')}:…`;
  return addr;
}

/** Liga o log: instrumenta o WebRTC e, com ?debug=net, monta o painel. Chamar uma vez no início. */
export function initNetLog() {
  (window as unknown as { fulanovNetLog: () => string }).fulanovNetLog = netLogText;
  hookRtc();
  if (NET_DEBUG) buildPanel();
}

// ---------- WebRTC ----------

/** Troca o RTCPeerConnection global por uma subclasse que registra ICE e estados (o PeerJS usa o global). */
function hookRtc() {
  const Native = window.RTCPeerConnection;
  if (!Native) {
    netLog('rtc', 'navegador sem RTCPeerConnection');
    return;
  }
  let count = 0;

  class LoggedPeerConnection extends Native {
    private readonly label = `pc${++count}`;

    constructor(config?: RTCConfiguration) {
      super(config);
      const id = this.label;
      const servers = config?.iceServers?.flatMap((s) => (Array.isArray(s.urls) ? s.urls : [s.urls])) ?? [];
      netLog('rtc', `${id} criado; servidores ICE: ${servers.join(', ') || 'nenhum'}`);

      this.addEventListener('icecandidate', (e) => {
        if (!e.candidate) return netLog('rtc', `${id} coleta de candidatos terminou`);
        const c = e.candidate;
        netLog('rtc', `${id} candidato local: ${c.type ?? '?'} ${c.protocol ?? '?'} ${maskAddress(c.address ?? '?')}`);
      });
      this.addEventListener('icecandidateerror', (e) => {
        const err = e as RTCPeerConnectionIceErrorEvent;
        netLog('rtc', `${id} erro de candidato: ${err.errorCode} ${err.errorText} (${err.url})`);
      });
      this.addEventListener('icegatheringstatechange', () => netLog('rtc', `${id} coleta: ${this.iceGatheringState}`));
      this.addEventListener('iceconnectionstatechange', () => {
        netLog('rtc', `${id} ICE: ${this.iceConnectionState}`);
        if (this.iceConnectionState === 'connected') void logSelectedPair(this, id);
        if (this.iceConnectionState === 'failed') void logPairs(this, id);
      });
      this.addEventListener('connectionstatechange', () => netLog('rtc', `${id} conexão: ${this.connectionState}`));
    }

    override async setRemoteDescription(desc: RTCSessionDescriptionInit) {
      netLog('rtc', `${this.label} descrição remota recebida (${desc.type})`);
      return super.setRemoteDescription(desc);
    }

    override async addIceCandidate(candidate?: RTCIceCandidateInit | null) {
      if (candidate?.candidate) {
        // Formato: "candidate:<f> <comp> <proto> <prio> <endereço> <porta> typ <tipo> ..."
        const parts = candidate.candidate.split(' ');
        netLog('rtc', `${this.label} candidato remoto: ${parts[7] ?? '?'} ${parts[2] ?? '?'} ${maskAddress(parts[4] ?? '?')}`);
      }
      return super.addIceCandidate(candidate ?? undefined);
    }
  }

  window.RTCPeerConnection = LoggedPeerConnection as typeof RTCPeerConnection;
}

async function logSelectedPair(pc: RTCPeerConnection, id: string) {
  const stats = await pc.getStats();
  stats.forEach((s) => {
    if (s.type !== 'candidate-pair' || !s.nominated || s.state !== 'succeeded') return;
    const local = stats.get(s.localCandidateId);
    const remote = stats.get(s.remoteCandidateId);
    netLog('rtc', `${id} par escolhido: local ${local?.candidateType}/${local?.protocol} ↔ remoto ${remote?.candidateType}/${remote?.protocol}`);
  });
}

async function logPairs(pc: RTCPeerConnection, id: string) {
  const stats = await pc.getStats();
  let pairs = 0;
  stats.forEach((s) => {
    if (s.type !== 'candidate-pair') return;
    pairs++;
    const local = stats.get(s.localCandidateId);
    const remote = stats.get(s.remoteCandidateId);
    netLog('rtc', `${id} par ${local?.candidateType}→${remote?.candidateType}: ${s.state}`);
  });
  if (!pairs) netLog('rtc', `${id} nenhum par de candidatos foi testado`);
}

// ---------- Painel (?debug=net) ----------

function buildPanel() {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;left:8px;bottom:8px;width:min(640px,60vw);z-index:10;' +
    'background:rgba(10,12,20,.88);color:#c8d3e0;font:11px/1.35 monospace;' +
    'border:1px solid #566c86;border-radius:4px;display:flex;flex-direction:column';

  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:6px;align-items:center;padding:4px 6px;border-bottom:1px solid #333c57';
  const title = document.createElement('span');
  title.textContent = 'LOG DE REDE';
  title.style.cssText = 'flex:1;color:#ffcd75';

  const button = (label: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'font:11px monospace;background:#333c57;color:#f4f4f4;border:0;padding:2px 8px;cursor:pointer';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
      (document.querySelector('canvas') as HTMLCanvasElement | null)?.focus();
    });
    return b;
  };

  panelText = document.createElement('pre');
  panelText.style.cssText = 'margin:0;padding:6px;height:28vh;overflow:auto;white-space:pre-wrap';

  bar.append(
    title,
    button('COPIAR', () => void copyLog(title)),
    button('BAIXAR', downloadLog),
    button('LIMPAR', () => {
      entries.length = 0;
      renderPanel();
    }),
    button('–', () => {
      panelText!.style.display = panelText!.style.display === 'none' ? 'block' : 'none';
    }),
  );
  box.append(bar, panelText);
  document.body.append(box);
  renderPanel();
}

function renderPanel() {
  renderQueued = false;
  if (!panelText) return;
  const atBottom = panelText.scrollTop + panelText.clientHeight >= panelText.scrollHeight - 4;
  panelText.textContent = entries.map(format).join('\n');
  if (atBottom) panelText.scrollTop = panelText.scrollHeight;
}

async function copyLog(title: HTMLElement) {
  const text = netLogText();
  let ok = false;
  try {
    // A API de clipboard só existe em página segura (https/localhost); no IP da rede local usa o fallback
    if (window.isSecureContext && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      ok = true;
    } else {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.append(area);
      area.select();
      ok = document.execCommand('copy');
      area.remove();
    }
  } catch {
    ok = false;
  }
  title.textContent = ok ? 'LOG DE REDE — copiado' : 'LOG DE REDE — falhou, use BAIXAR';
  setTimeout(() => (title.textContent = 'LOG DE REDE'), 2000);
}

function downloadLog() {
  const url = URL.createObjectURL(new Blob([netLogText()], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `fulanov-rede-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}
