import globals from "globals"

import { IScope } from "../common/interface"

export const SAFE_GLOBALS: IScope = {
    HTMLElement,
    setTimeout, clearTimeout,
    setInterval, clearInterval,
    requestAnimationFrame, cancelAnimationFrame,
    TextDecoder, TextEncoder
}

for (const name of Object.keys(globals.builtin)) {
    if (["eval", "globalThis", "Function"].includes(name)) {
        continue
    }
    SAFE_GLOBALS[name] = (globalThis as IScope)[name]
}
