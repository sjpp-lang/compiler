import { systemLib } from "./libs.js"
import * as templates from "./templaces.js"

class compiler {
    constructor (settings) {
        this.settings = settings
    }

    exec (parsed) {
        const settings = {
            ...this.settings
        }
        let result = `
/* Compiled with SJP++ Compiler
SJP++ is new programming language. */
        `
        for(let i = 0; i < parsed.length; i++) {
            const token = parsed[i]
            if (token.type === "var-create") {
                result += templates.varCreate.replace("name", token.name).replace("value", token.value.value)
            }
        }
    }
}

export default compiler
