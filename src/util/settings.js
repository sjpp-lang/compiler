const getSettings = (settings = {}) => {
    return {
        enableConsole: settings.enableConsole !== false,
        customConsole: settings.customConsole || null,
        enableScene: settings.enableScene !== false
    }
}

export default getSettings