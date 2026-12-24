import { levels } from './levels/index.js'
import { record } from './progress.js'
const query = new URLSearchParams(location.search)
export const level = levels.find((l) => l.id === query.get('level')) ?? levels[0]
const link = (l) => '?level=' + l.id
const $ = (s) => document.querySelector(s)
function campaign() {
  document.title = 'FAULT LINE · Choose a site'
  const main = document.createElement('main')
  main.innerHTML = '<header><h1>Choose a site</h1><span></span></header><section></section>'
  main.querySelector('header').prepend($('.brand'))
  let done = 0
  for (const [i, l] of levels.entries()) {
    const best = record(l)
    if (best.completed) done++
    const card = document.createElement('a')
    card.href = link(l)
    card.className = 'site'
    card.innerHTML = `<img src="levels/${l.id}.webp" alt="">
 <div><small>0${i + 1}</small><h2>${l.name}</h2><b aria-hidden="true">→</b></div>
 <p>${l.description}</p>
 <footer><span>Target $${l.budget}</span><span>Best ${best.completed ? '$' + best.cost : '—'}</span>
 <em class="${best.completed ? 'done' : ''}">${best.onBudget ? '✓ On budget' : best.completed ? '✓ Complete' : 'Unplayed'}</em></footer>`
    main.querySelector('section').append(card)
  }
  main.querySelector('header span').textContent = done + ' / ' + levels.length + ' complete'
  document.body.replaceChildren(main)
  document.body.className = 'campaign'
}
if (query.has('levels')) {
  campaign()
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) campaign()
  })
} else {
  document.title = 'FAULT LINE · ' + level.name
  document.body.dataset.environment = level.environment
  $('h1').textContent = level.name
  $('#scene').ariaLabel =
    level.name + '. Tap a member to mark it for removal. Drag to pan and pinch or scroll to zoom.'
  if (level !== levels[0]) $('.objective').textContent = level.description
  const i = levels.indexOf(level)
  $('#previous').href = link(levels.at(i - 1))
  $('#next').href = link(levels[(i + 1) % levels.length])
  $('#restart').href = link(level)
  const { play } = await import('./game.js')
  await play(level)
}
