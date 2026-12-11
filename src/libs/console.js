const ConsoleSJPP = class {
    constructor (settings = {}) {
        this.settings = {
            enableConsole: settings.enableConsole !== false,
            customConsole: settings.customConsole !== false ? settings.customConsole : null
        }
        this.functions = {
            "log": (...l) => {
                if (!this.settings.enableConsole) return
                if (this.settings.customConsole) return this.settings.customConsole.log(...l)
                console.log(...l)
            },
            "warn": (...l) => {
                if (!this.settings.enableConsole) return
                if (this.settings.customConsole) return this.settings.customConsole.warn(...l)
                console.warn(...l)
            },
            "error": (...l) => {
                if (!this.settings.enableConsole) return
                if (this.settings.customConsole) return this.settings.customConsole.error(...l)
                console.error(...l)
            }
        }
    }
}

export default ConsoleSJPP