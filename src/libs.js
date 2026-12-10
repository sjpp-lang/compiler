import ConsoleSJPP from "./libs/console.js"

const sysLib = {
    "consoleLog": ConsoleSJPP
}

const systemLib = (name) => {
    return sysLib[name]
}
