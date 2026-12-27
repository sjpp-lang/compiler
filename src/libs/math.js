import { wrap, unWrap } from "../util/wrap.js";

const MathSJPP = class {
    constructor (settings = {}) {
        this.functions = {
            random: () => {
                return wrap("num", Math.random())
            },
            min: (a, b) => {
                return wrap("num", Math.min(unWrap(a), unWrap(b)))
            },
            max: (a, b) => {
                return wrap("num", Math.max(unWrap(a), unWrap(b)))
            },
            randomPlus: (min, max) => {
                return wrap("num", Math.random() * (unWrap(max) - unWrap(min)) + unWrap(min))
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