import { wrap } from "../util/wrap.js";

const MathSJPP = class {
    constructor (settings = {}) {
        this.functions = {
            random: () => {
                return wrap("num", Math.random())
            }
        }
        this.exports = {
            default: {
                ...this.functions,
                PI: Math.PI,
                E: Math.E
            }
        }
    }
}

export default MathSJPP