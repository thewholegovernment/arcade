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
  let done = 0,
    earned = 0
  for (const [i, l] of levels.entries()) {
    const best = record(l)
    if (best.completed) done++
    const stars = best.stars || 0
    earned += stars
    const card = document.createElement('a')
    card.href = link(l)
    card.className = l.conditions ? 'site precision' : 'site'
    const status = best.completed ? 'Best $' + best.cost : 'Unplayed'
    card.innerHTML = `<img src="levels/${l.id}.webp" alt="">
      <span class="rating" aria-label="${stars} of 3 stars" title="${stars} of 3 stars">${'★'.repeat(stars)}<i>${'☆'.repeat(3 - stars)}</i></span>
      <div><small>${String(i + 1).padStart(2, '0')}</small><h2>${l.name}</h2><b aria-hidden="true">→</b></div>
      <p>${l.description}</p>
      <footer><span>Budget $${l.budget}</span><span>Expert $${l.expert}</span>
      <em class="${best.completed ? 'done' : ''}">${status}</em></footer>`
    main.querySelector('section').append(card)
  }
  main.querySelector('header span').innerHTML =
    `<span>${done} / ${levels.length} complete</span><b>★</b> ${earned} / ${3 * levels.length}`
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
  document.body.classList.toggle('building', !!level.camera.cutaway)
  document.body.classList.toggle('sequential', !!level.sequential)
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
