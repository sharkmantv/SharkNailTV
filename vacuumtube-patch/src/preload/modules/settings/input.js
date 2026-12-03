//maps keyboard, controller and mouse events to overlay actions

const directions = {
    'ArrowUp': 'up',
    'ArrowDown': 'down',
    'ArrowLeft': 'left',
    'ArrowRight': 'right'
}

const keyCodeNames = {
    4: 'Escape', 8: 'Backspace', 13: 'Enter', 19: 'ArrowUp', 20: 'ArrowDown',
    21: 'ArrowLeft', 22: 'ArrowRight', 23: 'Enter', 27: 'Escape',
    37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown',
    66: 'Enter', 111: 'Escape'
}

function eventKey(event) {
    if (event.key && event.key !== 'Unidentified') return event.key;
    return keyCodeNames[event.keyCode || event.which] || '';
}

/**
 * @param {object} actions - isOpen(), toggle(), close(), back(), move(direction), activate(node?)
 * @returns {{ markOpened: () => void }} - marks the open time, so the input that opened the overlay is ignored
 */
function listen(actions) {
    let openedAt = 0;

    const justOpened = () => (Date.now() - openedAt) < 100;

    const handleKey = (key) => {
        if (key === 'Escape' || key === 'Backspace') {
            actions.back()
        } else if (directions[key]) {
            actions.move(directions[key])
        } else if (key === 'Enter' || key === ' ') {
            actions.activate()
        }
    }

    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && String(e.key || '').toLowerCase() === 'o') {
            e.preventDefault()
            e.stopPropagation()
            actions.toggle()
        }
    }, true)

    //while the overlay is open every key is swallowed, otherwise leanback acts on it too
    for (const type of [ 'keydown', 'keyup' ]) {
        document.addEventListener(type, (e) => {
            if (!actions.isOpen()) return;

            e.preventDefault()
            e.stopPropagation()
            e.stopImmediatePropagation()

            if (type === 'keydown' && !justOpened()) handleKey(eventKey(e))
        }, true)
    }

    document.addEventListener('click', (e) => {
        if (!actions.isOpen() || justOpened()) return;

        if (e.target.classList.contains('vt-settings-backdrop')) {
            actions.close()
            return;
        }

        const node = e.target.closest('#vt-settings-overlay-root .vt-focusable')
        if (node) actions.activate(node)
    }, true)

    return { markOpened: () => { openedAt = Date.now() } };
}

module.exports = { listen }