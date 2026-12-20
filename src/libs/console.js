const ConsoleSJPP = class {
    constructor (settings = {}) {
        const cfg = {
            enableConsole: settings.enableConsole !== false,
            customConsole: settings.customConsole || null
        }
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
            }
        }
        this.exports = {
            write: (msg) => {
                console.log(msg)
                return msg
            }
        }
    }
}

export default ConsoleSJPP
