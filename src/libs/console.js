const ConsoleSJPP = class {
    constructor (settings) {
        this.settings = settings
        this.functions = {
            "log": (l) => {
                if (settings.enableConsole && !settings.customConsole) {
                    console.log(...l)
                }
            },
            "warn": (l) => {
                if (settings.enableConsole && !settings.customConsole) {
                    console.warn(...l)
                }
            },
            "error": (l) => {
                if (settings.enableConsole && !settings.customConsole) {
                    console.error(...l)
                }
            }
        }
        this.types = {}
    }
}

export default ConsoleSJPP