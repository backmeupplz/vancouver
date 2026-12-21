// Send feedback… (#1707, as Plaintext's #1575): an email to support with the site's build, the browser and system and
// the language filled in, nothing else (no view, no name, no progress).
export const SUPPORT = 'support@borodutch.com'

// { subject, url (mailto:), text (what the Copy offer copies) }; `version`: the build's short commit, '' when unknown
export function feedbackMail({ version = '', os = '', device = '', language = '' }) {
  const v = version && ` ${version}`
  const subject = `Vancouver in code feedback (Web${v})`
  const details = [['App', `Vancouver in code Web${v}`], ['System', os], ['Device', device], ['Language', language]]
    .filter(([, x]) => x)
    .map(([k, x]) => `${k}: ${x}\n`)
    .join('')
  // encodeURIComponent leaves !'()* alone; mail apps differ on those, so they're encoded too
  const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  const url = `mailto:${SUPPORT}?subject=${enc(subject)}&body=${enc(`\n\n--\n${details}`.replace(/\n/g, '\r\n'))}`
  return { subject, url, text: `To: ${SUPPORT}\nSubject: ${subject}\n\n${details}` }
}

// this browser and system, e.g. "Chrome 131 on Android 14"; `hi`: Chromium's userAgentData high-entropy values (the
// real OS version, which the user agent string freezes, and a phone's model; no permission asked), when they came
export function browserName(ua = navigator.userAgent, hi = null, touch = 0) {
  const b = [['Chrome', /CriOS\/(\d+)/], ['Firefox', /FxiOS\/(\d+)/], ['Edge', /EdgiOS\/(\d+)/], ['Edge', /Edg\/(\d+)/], ['Opera', /OPR\/(\d+)/],
    ['Firefox', /Firefox\/(\d+)/], ['Chrome', /Chrome\/(\d+)/], ['Safari', /Version\/(\d+)[.\d]* .*Safari/]]
    .map(([n, r]) => [n, ua.match(r)])
    .find(([, m]) => m)
  const pv = hi?.platformVersion?.split('.') || []
  const ios = ua.match(/(iPhone|iPad).* OS (\d+)_(\d+)/), sv = ua.match(/Version\/(\d+)\.?(\d*)/)
  // iOS 26 says OS 18_6: Safari's Version/26.x is the real one; Chrome and Firefox there give no other, so 18.6 or later
  const iv = sv && +sv[1] >= 26 ? `${sv[1]}.${sv[2] || 0}` : ios && `${ios[2]}.${ios[3]}${ios[2] === '18' && ios[3] === '6' && !sv ? '+' : ''}`
  const os = ios ? `${ios[1] === 'iPad' ? 'iPadOS' : 'iOS'} ${iv}`
    : /Android/.test(ua) ? `Android ${pv[0] || ua.match(/Android (\d+(?:\.\d+)?)/)?.[1] || ''}`.trim()
    : /CrOS/.test(ua) ? 'ChromeOS'
    : /Mac OS X/.test(ua) ? (touch > 1 ? `iPadOS ${sv?.[1] || ''}`.trim() : `macOS ${pv[0] ? pv.slice(0, 2).join('.') : ''}`.trim()) // an iPad asks for desktop sites as a Mac
    : /Windows/.test(ua) ? (pv[0] ? (+pv[0] >= 13 ? 'Windows 11' : 'Windows 10') : 'Windows')
    : /Linux/.test(ua) ? 'Linux' : ''
  return { os: [b && `${b[0]} ${b[1][1]}`, os].filter(Boolean).join(' on '), device: hi?.model || '' }
}
let hi = null // (asked at load: the click opens the email at once)
globalThis.navigator?.userAgentData?.getHighEntropyValues?.(['platformVersion', 'model']).then((v) => { hi = v }, () => {})

// copies `text`: the Clipboard API, else (an embed not allowed it, plain http) the old way through a selection
function copy(text) {
  return Promise.resolve().then(() => navigator.clipboard.writeText(text)).catch(() => {
    const t = document.createElement('textarea')
    t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0'
    document.body.append(t); t.select(); t.setSelectionRange(0, text.length) // (iOS)
    const ok = document.execCommand('copy'); t.remove()
    if (!ok) throw new Error('copy refused')
  })
}

// Opens the email in a new tab, so a web mail handler (Gmail) never replaces the page and a game with it. A page can't
// tell whether a mail app took the link, so a pop in the toast column (`stack`) offers the address and details to copy;
// it stays while the pointer or focus is on it.
let last = -Infinity
export function sendFeedback(stack = document.body) {
  if (performance.now() - last < 1500) return // a double click: one email
  last = performance.now()
  const f = feedbackMail({ version: document.querySelector('meta[name="build"]')?.content || '', ...browserName(navigator.userAgent, hi, navigator.maxTouchPoints), language: navigator.language })
  window.open(f.url, '_blank', 'noopener')
  stack.querySelector('.fb-pop')?.remove()
  const pop = document.createElement('div')
  pop.className = 'panel toast fb-pop'
  pop.setAttribute('role', 'status')
  let end = 0
  const arm = () => { clearTimeout(end); end = setTimeout(() => ((matchMedia('(hover: hover)').matches && pop.matches(':hover')) || pop.contains(document.activeElement) ? arm() : pop.remove()), 10000) }
  const say = (html, focused = false) => {
    pop.innerHTML = html
    if (focused) { pop.tabIndex = -1; pop.focus() } // (the Copy button it was on is gone)
    arm()
  }
  stack.prepend(pop) // empty first, so screen readers announce what goes in
  requestAnimationFrame(() => {
    say('No email opened? <button type="button">Copy</button> the address and details, then paste them into an email.')
    pop.querySelector('button').onclick = () => {
      const focused = pop.contains(document.activeElement) // (before the copy's selection takes the focus)
      copy(f.text).then(
        () => say(`Copied. Send them to <span class="selectable">${SUPPORT}</span>.`, focused),
        () => say(`Send these to ${SUPPORT}:<pre class="selectable">${f.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`, focused))
    }
  })
}
