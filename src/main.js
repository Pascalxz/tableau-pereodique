import './style.css'
import gsap from 'gsap'
import { DATA } from './data.js'

/* ============================================================
   Le tableau périodique de Thomas — logique principale
   ============================================================ */
const els  = DATA.elements
const cats = DATA.cats
const byNum = {}
els.forEach(e => { byNum[e.num] = e })

const $ = s => document.querySelector(s)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const DPR = Math.min(window.devicePixelRatio || 1, 2)

/* ------------------------------------------------------------
   1. SONS RÉTRO — chiptune via Web Audio
   ------------------------------------------------------------ */
let actx = null, master = null, soundOn = true, lastHover = 0
function audioInit () {
  if (actx) return
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    actx = new AC()
    master = actx.createGain()
    master.gain.value = 0.16
    master.connect(actx.destination)
  } catch (_) { actx = null }
}
function tone (freq, start, dur, type, vol) {
  if (!actx) return
  const t = actx.currentTime + start
  const o = actx.createOscillator()
  const g = actx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(master)
  o.start(t); o.stop(t + dur + 0.04)
}
function sfxHover () {
  if (!soundOn || !actx) return
  const now = performance.now()
  if (now - lastHover < 70) return
  lastHover = now
  tone(1245, 0, 0.04, 'square', 0.15)
}
function sfxOpen () {
  if (!soundOn || !actx) return
  tone(523, 0, 0.07, 'square', 0.5)
  tone(659, 0.06, 0.07, 'square', 0.5)
  tone(988, 0.12, 0.14, 'square', 0.5)
}
function sfxClose () {
  if (!soundOn || !actx) return
  tone(523, 0, 0.07, 'square', 0.42)
  tone(392, 0.06, 0.12, 'triangle', 0.42)
}
function sfxBlip () {
  if (!soundOn || !actx) return
  tone(740, 0, 0.05, 'square', 0.3)
}
;['pointerdown', 'keydown', 'touchstart'].forEach(ev => {
  window.addEventListener(ev, () => {
    audioInit()
    if (actx && actx.state === 'suspended') actx.resume()
  }, { passive: true })
})

/* ------------------------------------------------------------
   2. PARTICULES — explosion pixel au clic
   ------------------------------------------------------------ */
const fxCv = $('#fx')
const fctx = fxCv.getContext('2d')
function fitFx () {
  fxCv.width = Math.floor(innerWidth * DPR)
  fxCv.height = Math.floor(innerHeight * DPR)
  fxCv.style.width = innerWidth + 'px'
  fxCv.style.height = innerHeight + 'px'
  fctx.setTransform(DPR, 0, 0, DPR, 0, 0)
}
fitFx()
let parts = [], fxRAF = null
function burst (x, y, color) {
  if (reduced) return
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.5
    const sp = 2.4 + Math.random() * 4.6
    parts.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 2.4,
      life: 1,
      size: 3 + (Math.random() * 4 | 0),
      color: Math.random() < 0.35 ? '#2c2741' : color
    })
  }
  if (!fxRAF) fxRAF = requestAnimationFrame(fxTick)
}
function fxTick () {
  fctx.clearRect(0, 0, innerWidth, innerHeight)
  parts = parts.filter(p => p.life > 0)
  for (const p of parts) {
    p.x += p.vx; p.y += p.vy
    p.vy += 0.34; p.vx *= 0.99
    p.life -= 0.024
    fctx.globalAlpha = Math.max(p.life, 0)
    fctx.fillStyle = p.color
    fctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size)
  }
  fctx.globalAlpha = 1
  if (parts.length) fxRAF = requestAnimationFrame(fxTick)
  else fxRAF = null
}
function burstFromEl (el, color) {
  const r = el.getBoundingClientRect()
  burst(r.left + r.width / 2, r.top + r.height / 2, color)
}
window.addEventListener('resize', fitFx)

/* ------------------------------------------------------------
   3. PIXELISATION DES ICÔNES — emoji en basse résolution
   ------------------------------------------------------------ */
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
function pixelEmoji (ch, displayPx) {
  try {
    const low = 22
    const tmp = document.createElement('canvas')
    tmp.width = tmp.height = low
    const tc = tmp.getContext('2d')
    tc.textAlign = 'center'
    tc.textBaseline = 'middle'
    tc.font = '18px ' + EMOJI_FONT
    tc.fillText(ch, low / 2, low / 2 + 1)
    const c = document.createElement('canvas')
    c.width = Math.round(displayPx * DPR)
    c.height = Math.round(displayPx * DPR)
    c.style.width = c.style.height = displayPx + 'px'
    c.className = 'em'
    const cc = c.getContext('2d')
    cc.imageSmoothingEnabled = false
    cc.drawImage(tmp, 0, 0, c.width, c.height)
    return c
  } catch (_) {
    const s = document.createElement('span')
    s.className = 'em em-fb'
    s.textContent = ch
    return s
  }
}

/* ------------------------------------------------------------
   4. SCHÉMA DE L'ATOME — modèle de Bohr animé
   ------------------------------------------------------------ */
// Couches électroniques calculées par remplissage d'Aufbau.
const ORBITALS = [
  [1, 2], [2, 2], [2, 6], [3, 2], [3, 6], [4, 2], [3, 10], [4, 6], [5, 2], [4, 10],
  [5, 6], [6, 2], [4, 14], [5, 10], [6, 6], [7, 2], [5, 14], [6, 10], [7, 6]
]
function shellsFor (Z) {
  const sh = []
  let left = Z
  for (const [n, cap] of ORBITALS) {
    if (left <= 0) break
    const e = Math.min(left, cap)
    sh[n - 1] = (sh[n - 1] || 0) + e
    left -= e
  }
  return sh.filter(x => x > 0)
}

const bohrCv = $('#d-bohr')
const bctx = bohrCv.getContext('2d')
const BOHR = 210
bohrCv.width = Math.round(BOHR * DPR)
bohrCv.height = Math.round(BOHR * DPR)
let bohrEl = null, bohrRAF = null

function drawBohr (now) {
  const e = bohrEl
  if (!e) return
  const cx = BOHR / 2, cy = BOHR / 2
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0)
  bctx.clearRect(0, 0, BOHR, BOHR)
  const shells = shellsFor(e.num)
  const color = cats[e.cat][1]
  const n = shells.length
  const r0 = 22
  const step = n > 1 ? Math.min(12, (94 - r0) / (n - 1)) : 0
  // orbites
  bctx.strokeStyle = 'rgba(44,39,65,.26)'
  bctx.lineWidth = 1.5
  for (let i = 0; i < n; i++) {
    bctx.beginPath()
    bctx.arc(cx, cy, r0 + i * step, 0, Math.PI * 2)
    bctx.stroke()
  }
  // électrons
  for (let i = 0; i < n; i++) {
    const r = r0 + i * step
    const cnt = shells[i]
    const dir = i % 2 ? -1 : 1
    const base = (reduced ? 0 : now * (0.0004 + i * 0.00016) * dir) + i * 0.6
    for (let j = 0; j < cnt; j++) {
      const a = base + j * (Math.PI * 2 / cnt)
      const x = cx + Math.cos(a) * r
      const y = cy + Math.sin(a) * r
      bctx.beginPath()
      bctx.arc(x, y, 3.3, 0, Math.PI * 2)
      bctx.fillStyle = color
      bctx.fill()
      bctx.lineWidth = 1
      bctx.strokeStyle = 'rgba(44,39,65,.6)'
      bctx.stroke()
    }
  }
  // noyau
  bctx.beginPath()
  bctx.arc(cx, cy, 15, 0, Math.PI * 2)
  bctx.fillStyle = color
  bctx.fill()
  bctx.lineWidth = 2
  bctx.strokeStyle = '#2c2741'
  bctx.stroke()
  bctx.fillStyle = '#2c2741'
  bctx.font = '14px "VT323", monospace'
  bctx.textAlign = 'center'
  bctx.textBaseline = 'middle'
  bctx.fillText(e.sym, cx, cy + 1)
}
function bohrLoop (now) { drawBohr(now); bohrRAF = requestAnimationFrame(bohrLoop) }
function startBohr (e) {
  bohrEl = e
  if (bohrRAF) cancelAnimationFrame(bohrRAF)
  if (reduced) drawBohr(0)
  else bohrRAF = requestAnimationFrame(bohrLoop)
}
function stopBohr () {
  if (bohrRAF) cancelAnimationFrame(bohrRAF)
  bohrRAF = null
}

/* ------------------------------------------------------------
   5. LÉGENDE / FILTRES PAR FAMILLE
   ------------------------------------------------------------ */
const legend = $('#legend')
let activeCat = null
Object.entries(cats).forEach(([key, [label, color]]) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'chip'
  b.dataset.cat = key
  const i = document.createElement('i')
  i.style.background = color
  const s = document.createElement('span')
  s.textContent = label
  b.append(i, s)
  b.addEventListener('mouseenter', sfxHover)
  b.addEventListener('click', () => {
    sfxBlip()
    activeCat = (activeCat === key) ? null : key
    document.querySelectorAll('.chip').forEach(c =>
      c.classList.toggle('is-on', c.dataset.cat === activeCat))
    applyFilters()
  })
  legend.appendChild(b)
})

/* ------------------------------------------------------------
   6. CONSTRUCTION DE LA GRILLE
   ------------------------------------------------------------ */
const table = $('#table')
function blank () { const d = document.createElement('div'); d.className = 'gap'; return d }
function randFloat (inner) {
  inner.style.setProperty('--fdur', (3.3 + Math.random() * 2.6).toFixed(2) + 's')
  inner.style.setProperty('--fdelay', (-Math.random() * 5).toFixed(2) + 's')
}
function makeTile (e) {
  const color = cats[e.cat][1]
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'el'
  b.style.setProperty('--c', color)
  b.dataset.num = e.num
  b.dataset.cat = e.cat
  b.dataset.name = e.nm.toLowerCase()
  b.dataset.sym = e.sym.toLowerCase()
  b.setAttribute('aria-label', e.nm + ' — numéro ' + e.num)
  b.title = e.nm
  const inner = document.createElement('div')
  inner.className = 'el-inner'
  randFloat(inner)
  const num = document.createElement('span'); num.className = 'num'; num.textContent = e.num
  const mass = document.createElement('span'); mass.className = 'mass'; mass.textContent = Math.round(e.mass)
  const em = pixelEmoji(e.emoji, 20)
  const sym = document.createElement('span'); sym.className = 'sym'; sym.textContent = e.sym
  inner.append(num, mass, em, sym)
  b.appendChild(inner)
  b.addEventListener('mouseenter', sfxHover)
  b.addEventListener('click', () => { burstFromEl(b, color); openDetail(e.num) })
  return b
}
function placeholderTile (label, color, target) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'el'
  b.style.setProperty('--c', color)
  b.setAttribute('aria-label', 'Voir les éléments ' + label)
  b.title = label
  const inner = document.createElement('div')
  inner.className = 'el-inner'
  randFloat(inner)
  const em = pixelEmoji('⬇️', 18)
  const sym = document.createElement('span'); sym.className = 'sym ph'; sym.textContent = label
  inner.append(em, sym)
  b.appendChild(inner)
  b.addEventListener('mouseenter', sfxHover)
  b.addEventListener('click', () => { burstFromEl(b, color); openDetail(target) })
  return b
}

const mainEls = els.filter(e => e.per <= 7)
const grid = {}
mainEls.forEach(e => { grid[e.per + '-' + e.grp] = e })

for (let per = 1; per <= 7; per++) {
  for (let grp = 1; grp <= 18; grp++) {
    const e = grid[per + '-' + grp]
    if (e) table.appendChild(makeTile(e))
    else if (per === 6 && grp === 3) table.appendChild(placeholderTile('57-71', cats.lanthanide[1], 57))
    else if (per === 7 && grp === 3) table.appendChild(placeholderTile('89-103', cats.actinide[1], 89))
    else table.appendChild(blank())
  }
}
const spacer = document.createElement('div'); spacer.className = 'fblock'; table.appendChild(spacer)

function appendFRow (list, label) {
  const lab = document.createElement('div')
  lab.className = 'frow-label'
  lab.textContent = label
  table.appendChild(lab)
  list.forEach(e => table.appendChild(makeTile(e)))
  for (let i = 2 + list.length; i < 18; i++) table.appendChild(blank())
}
appendFRow(els.filter(e => e.num >= 57 && e.num <= 71), 'Lanthanides')
appendFRow(els.filter(e => e.num >= 89 && e.num <= 103), 'Actinides')

/* ------------------------------------------------------------
   7. RECHERCHE + FILTRE + COMPTEUR
   ------------------------------------------------------------ */
const search = $('#search')
const countEl = $('#count')
function updateCount (n) {
  countEl.textContent = (n >= 118)
    ? '118 éléments'
    : n + ' élément' + (n > 1 ? 's' : '') + ' affiché' + (n > 1 ? 's' : '')
}
function applyFilters () {
  const q = search.value.trim().toLowerCase()
  let visible = 0
  document.querySelectorAll('.el[data-num]').forEach(t => {
    const okCat = !activeCat || t.dataset.cat === activeCat
    const okQ = !q || t.dataset.name.includes(q) || t.dataset.sym === q || t.dataset.sym.includes(q)
    const show = okCat && okQ
    if (show) visible++
    t.classList.toggle('dim', !show)
    t.classList.toggle('match', !!q && show && q.length > 0)
  })
  updateCount(visible)
}
search.addEventListener('input', applyFilters)

/* ------------------------------------------------------------
   8. TOGGLES + BOUTON HASARD
   ------------------------------------------------------------ */
const tRead = $('#t-read')
const tSound = $('#t-sound')
let autoReadOn = true
function setToggle (btn, on) {
  btn.classList.toggle('is-on', on)
  btn.setAttribute('aria-pressed', String(on))
}
tRead.addEventListener('click', () => {
  autoReadOn = !autoReadOn
  setToggle(tRead, autoReadOn)
  sfxBlip()
})
tSound.addEventListener('click', () => {
  soundOn = !soundOn
  setToggle(tSound, soundOn)
  if (soundOn) { audioInit(); if (actx) actx.resume(); sfxBlip() }
})
$('#random').addEventListener('click', () => {
  openDetail(1 + Math.floor(Math.random() * 118))
})

/* ------------------------------------------------------------
   9. FICHE D'UN ÉLÉMENT + AUDIO (118 voix + repli synthèse)
   ------------------------------------------------------------ */
const overlay = $('#overlay')
const sheet = $('#sheet')
const dBar = $('#d-bar')
const dTile = $('#d-tile'), dEm = $('#d-em'), dSym = $('#d-sym')
const dName = $('#d-name'), dMeta = $('#d-meta'), dCat = $('#d-cat'), dDesc = $('#d-desc')
const fMass = $('#f-mass'), fMelt = $('#f-melt'), fBoil = $('#f-boil'), fDisc = $('#f-disc')
const bListen = $('#b-listen')
let currentNum = null

const fmtTemp = t => (t == null ? 'inconnu' : String(t).replace('-', '−') + ' °C')
const fmtMass = m => String(m).replace('.', ',') + ' u'

function openDetail (num) {
  const e = byNum[num]
  if (!e) return
  currentNum = num
  const color = cats[e.cat][1]
  dBar.textContent = e.sym + ' — ' + e.nm
  dTile.style.background = color
  dEm.innerHTML = ''
  dEm.appendChild(pixelEmoji(e.emoji, 52))
  dSym.textContent = e.sym
  dName.textContent = e.nm
  dMeta.textContent = 'Numéro ' + e.num + '  ·  Symbole ' + e.sym
  dCat.textContent = cats[e.cat][0]
  dCat.style.background = color
  fMass.textContent = fmtMass(e.mass)
  fMelt.textContent = fmtTemp(e.melt)
  fBoil.textContent = fmtTemp(e.boil)
  fDisc.textContent = e.disc
  dDesc.innerHTML = e.desc.split(' ').map(w => '<span class="read">' + w + '</span>').join(' ')
  overlay.classList.add('show')
  startBohr(e)
  sfxOpen()
  if (!reduced) {
    if (innerWidth <= 640) {
      gsap.fromTo(sheet, { yPercent: 100, autoAlpha: 1 },
        { yPercent: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform' })
    } else {
      gsap.fromTo(sheet, { scale: 0.58, y: 44, autoAlpha: 0 },
        { scale: 1, y: 0, autoAlpha: 1, duration: 0.44, ease: 'back.out(1.7)', clearProps: 'transform' })
      gsap.fromTo(dTile, { rotation: -14, scale: 0.4 },
        { rotation: 0, scale: 1, duration: 0.62, ease: 'elastic.out(1,.6)', delay: 0.08, clearProps: 'transform' })
    }
  }
  if (autoReadOn) speak(e)
}
function closeDetail () {
  overlay.classList.remove('show')
  stopSpeak()
  stopBohr()
  sfxClose()
}

$('#d-close').addEventListener('click', closeDetail)
overlay.addEventListener('click', ev => { if (ev.target === overlay) closeDetail() })
$('#b-prev').addEventListener('click', () => { let n = currentNum - 1; if (n < 1) n = 118; openDetail(n) })
$('#b-next').addEventListener('click', () => { let n = currentNum + 1; if (n > 118) n = 1; openDetail(n) })
document.addEventListener('keydown', e => {
  if (!overlay.classList.contains('show')) return
  if (e.key === 'Escape') closeDetail()
  if (e.key === 'ArrowLeft') $('#b-prev').click()
  if (e.key === 'ArrowRight') $('#b-next').click()
})

// Audio : MP3 préenregistrés (voix française) + repli synthèse navigateur
const TTS = (typeof window !== 'undefined' && window.speechSynthesis) ? window.speechSynthesis : null
const canSpeak = !!(TTS && typeof window.SpeechSynthesisUtterance === 'function')
let words = []
let audioEl = null
let hlTimer = null

function clearHighlight () {
  document.querySelectorAll('.d-desc .read.on').forEach(s => s.classList.remove('on'))
}
function stopSpeak () {
  if (canSpeak) { try { TTS.cancel() } catch (_) {} }
  if (audioEl) { try { audioEl.pause(); audioEl.currentTime = 0 } catch (_) {} }
  bListen.classList.remove('playing')
  clearInterval(hlTimer)
  clearHighlight()
}
function runHighlight (durationMs) {
  clearInterval(hlTimer); clearHighlight()
  words = Array.from(dDesc.querySelectorAll('.read'))
  if (!words.length || !durationMs || !isFinite(durationMs)) return
  const step = durationMs / words.length
  let i = 0
  hlTimer = setInterval(() => {
    clearHighlight()
    if (i < words.length) { words[i].classList.add('on'); i++ }
    else clearInterval(hlTimer)
  }, step)
}
function speakBrowser (e) {
  if (!canSpeak) {
    bListen.textContent = '🔇 Audio indisponible'
    bListen.disabled = true
    setTimeout(() => { bListen.textContent = '🔊  Écouter'; bListen.disabled = false }, 2000)
    return
  }
  words = Array.from(dDesc.querySelectorAll('.read'))
  let u
  try { u = new SpeechSynthesisUtterance(e.nm + '. ' + e.desc) } catch (_) { return }
  u.lang = 'fr-CA'
  let v = []
  try { v = TTS.getVoices() || [] } catch (_) {}
  const fv = v.find(x => /fr-CA/i.test(x.lang)) || v.find(x => /fr/i.test(x.lang))
  if (fv) u.voice = fv
  u.rate = 0.92
  let wi = -1
  u.onboundary = ev => {
    if (ev.name && ev.name !== 'word') return
    if (wi >= 0 && wi < words.length) { clearHighlight(); words[wi].classList.add('on') }
    wi++
  }
  u.onstart = () => bListen.classList.add('playing')
  u.onend = () => { bListen.classList.remove('playing'); clearHighlight() }
  u.onerror = () => { bListen.classList.remove('playing'); clearHighlight() }
  try { TTS.speak(u) } catch (_) { bListen.classList.remove('playing') }
}
function speak (e) {
  stopSpeak()
  if (!audioEl) audioEl = new Audio()
  audioEl.src = '/audio/' + e.num + '.mp3'
  bListen.classList.add('playing')
  let usedFallback = false
  audioEl.onloadedmetadata = () => { runHighlight(audioEl.duration * 1000) }
  audioEl.onended = () => { bListen.classList.remove('playing'); clearInterval(hlTimer); clearHighlight() }
  audioEl.onerror = () => {
    if (usedFallback) return
    usedFallback = true
    bListen.classList.remove('playing')
    speakBrowser(e)
  }
  const p = audioEl.play()
  if (p && p.catch) {
    p.catch(() => {
      if (!usedFallback) { usedFallback = true; bListen.classList.remove('playing'); speakBrowser(e) }
    })
  }
}
bListen.addEventListener('click', () => { if (currentNum) speak(byNum[currentNum]) })
$('#b-stop').addEventListener('click', stopSpeak)
if (canSpeak && 'onvoiceschanged' in TTS) { try { TTS.onvoiceschanged = () => {} } catch (_) {} }

/* ------------------------------------------------------------
   10. ANIMATION D'INTRO
   ------------------------------------------------------------ */
function runIntro () {
  const tiles = document.querySelectorAll('#table .el, #table .frow-label')
  if (reduced) { table.classList.add('floaty'); return }
  gsap.set('header .kicker, .sub', { autoAlpha: 0 })
  gsap.set('.title', { autoAlpha: 0, y: -42, scale: 0.6 })
  gsap.set('main .win', { autoAlpha: 0, y: 26 })
  gsap.set(tiles, { autoAlpha: 0, y: 26, scale: 0.6 })
  const tl = gsap.timeline()
  tl.to('header .kicker', { autoAlpha: 1, duration: 0.35, ease: 'power2.out' })
    .to('.title', { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, ease: 'elastic.out(1,.55)' }, '-=.12')
    .to('.sub', { autoAlpha: 1, duration: 0.35 }, '-=.5')
    .to('main .win', { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.12, ease: 'back.out(1.5)' }, '-=.2')
    .to(tiles, {
      autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.9)',
      stagger: { each: 0.008, from: 'start' }
    }, '-=.05')
    .add(() => {
      gsap.set('#table .el', { clearProps: 'transform,visibility' })
      gsap.set('#table .frow-label', { clearProps: 'transform,visibility' })
      table.classList.add('floaty')
      gsap.to('.title', { y: '+=5', duration: 2.4, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    })
}

updateCount(118)
runIntro()
