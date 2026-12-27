import getSettings from "../util/settings.js"

const ConsoleSJPP = class {
    constructor (settings = {}) {
        const cfg = getSettings(settings)
        this.functions = {
            "log": (...l) => {
                if (!cfg.enableConsole) return
                if (cfg.customConsole) return cfg.customConsole.log(...l)
                console.log(...l)
            },
            "warn": (...l) => {
                if (!cfg.enableConsole) return
                if (cfg.customConsole) return cfg.customConsole.warn(...l)
                console.warn(...l)
            },
            "error": (...l) => {
                if (!cfg.enableConsole) return
                if (cfg.customConsole) return cfg.customConsole.error(...l)
                console.error(...l)
            },
            "clear": () => {
                console.clear()
            }
        }
        this.exports = {
            write: (...l) => {
                const first = l[0]
                if (!cfg.enableConsole) return first
                if (cfg.customConsole) {
                    if (typeof cfg.customConsole.log === "function") return cfg.customConsole.log(...l)
                    return first
                }
                console.log(...l)
                return first
            }
        }
    }
}

export default ConsoleSJPP