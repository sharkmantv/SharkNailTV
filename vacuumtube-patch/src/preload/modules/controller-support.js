//controller support with console parity
//leanback maps gamepad codes (32768 + button index) itself, we just have to emit the key events for it

const { ipcRenderer } = require('electron')
const controller = require('../util/controller')
const ui = require('../util/ui')
const localeProvider = require('../util/localeProvider')
const configManager = require('../config')
const config = configManager.get()

module.exports = async () => {
    const customKeyCodes = { //custom VacuumTube mappings
        32776: 16001,  //select -> vt volume down
        32777: 16002,  //start  -> vt volume up
        32778: 16000   //l3     -> vt mute
    }

    let hasPressedAnyButton = false;

    const runningOnSteam = await ipcRenderer.invoke('is-steam')

    if (runningOnSteam) {
        setTimeout(async () => {
            if (!hasPressedAnyButton) {
                await localeProvider.waitUntilAvailable()

                const locale = localeProvider.getLocale()
                ui.toast('VacuumTube', locale.general.steam_controller_notice)
            }
        }, 15000)
    }

    controller.on('down', (e) => {
        hasPressedAnyButton = true;
        simulateKeyDown(customKeyCodes[e.code] ?? e.code)
    })

    controller.on('up', (e) => {
        simulateKeyUp(customKeyCodes[e.code] ?? e.code)
    })

    const keyInfo = {
        32768: ['Enter', 'Enter'],
        32769: ['Escape', 'Escape'],
        32780: ['ArrowUp', 'ArrowUp'],
        32781: ['ArrowDown', 'ArrowDown'],
        32782: ['ArrowLeft', 'ArrowLeft'],
        32783: ['ArrowRight', 'ArrowRight'],
        32785: ['ArrowUp', 'ArrowUp'],
        32786: ['ArrowDown', 'ArrowDown'],
        32787: ['ArrowLeft', 'ArrowLeft'],
        32788: ['ArrowRight', 'ArrowRight']
    }

    function dispatchControllerKey(type, keyCode) {
        const info = keyInfo[keyCode] || ['Unidentified', ''];
        let event;
        try {
            event = new KeyboardEvent(type, {
                key: info[0],
                code: info[1],
                bubbles: true,
                cancelable: true
            });
            // Older WebViews ignore the deprecated init fields; define them explicitly for Leanback.
            Object.defineProperty(event, 'keyCode', { get: () => keyCode });
            Object.defineProperty(event, 'which', { get: () => keyCode });
        } catch (_) {
            event = new Event(type, { bubbles: true, cancelable: true });
            try {
                Object.defineProperty(event, 'keyCode', { value: keyCode });
                Object.defineProperty(event, 'which', { value: keyCode });
            } catch (_) {}
        }
        document.dispatchEvent(event);
    }

    function simulateKeyDown(keyCode) {
        if (!config.controller_support) return;
        dispatchControllerKey('keydown', keyCode);
    }

    function simulateKeyUp(keyCode) {
        if (!config.controller_support) return;
        dispatchControllerKey('keyup', keyCode);
    }
}