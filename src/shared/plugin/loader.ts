import { CoCoWidgetLoaderConstructor } from "../packages/plugin-sdk/src/widget-loader/coco"
import type { InternalWidgetLoaderConstructor } from "../packages/plugin-sdk/src/widget-loader/internal"
import * as Language from "../ui/language"
import * as Blink from "../packages/@crc/blink/src"
import * as BlinkDi from "../packages/@crc/blink/src/core/di"
import { createConsole, createSandbox, incept, ISandbox, SAFE_GLOBALS } from "../secure/sandbox"
import { IPluginAssets } from "./assets"
import { IPluginRegistration, REGISTRATIONS } from "./registration"
import { IPluginPermission } from "./interfaces"
import { addLines, ILine, lineTemplate } from "../../editor/widget/template"
import { createBlockSnippetSetter } from "./snippet-for-plugin"
import { extendCustomWidgetMessage, getWidgetNameLanguageId } from "../widget/custom/language"
import { EditorConsole } from "../player/console"

function require(requireMap: Record<string, any>, id: string): any {
    return requireMap[id]
}

export class PluginLoader {

    private readonly sandbox: ISandbox

    private readonly registrationModule
    private readonly requireMap: Record<string, any>

    private readonly globals: Partial<Window & typeof globalThis>

    private readonly scopedBlocks: Set<string>

    public constructor(
        private readonly packageName: string,
        private readonly assets: IPluginAssets,
        private readonly permission: IPluginPermission | undefined
    ) {
        this.globals = this.buildGlobals()
        this.sandbox = createSandbox({
            globals: this.globals
        })
        this.registrationModule = this.buildRegistrationModule(REGISTRATIONS)
        this.requireMap = {
            "@oldsquaw-coco-next/plugin-sdk": this.registrationModule,
            "@oldsquaw-coco-next/plugin-sdk/self": { assets },
            "@oldsquaw-coco-next/plugin-sdk/blink": this.buildBlink(),
            "@oldsquaw-coco-next/plugin-sdk/blink/dist/core/di": BlinkDi
        }
        this.scopedBlocks = new Set()
    }

    private buildGlobals(this: this): Partial<Window & typeof globalThis> {
        const pluginConsole = createConsole({
            interceptMessage: (message) => {
                if (message.label !== undefined) {
                    message.label = `[插件 ${this.packageName}] ${message.label}`
                } else {
                    message.data.unshift(`[插件 ${this.packageName}]`)
                }
                return message
            }
        })
        const rewrite: Partial<typeof window> = { ...SAFE_GLOBALS, eval, console: pluginConsole }
        const globals: Partial<typeof window> = incept({
            object: window,
            rewrite,
            bypass: BYPASS_GLOBALS,
            warn(p) { pluginConsole.warn(`已拦截禁用的功能 ${String(p)}`) }
        })
        if (this.permission === undefined) {
            return globals
        }
        if (this.permission.network) {
            Object.assign(rewrite, {
                XMLHttpRequest, fetch, FormData, URLSearchParams,
                document: incept({
                    object: document,
                    rewrite: {
                        get cookie() { return document.cookie },
                        set cookie(value) { document.cookie = value }
                    },
                    warn(p) { pluginConsole.warn(`已拦截禁用的功能 document.${String(p)}`) }
                })
            })
        }
        return globals
    }

    private buildRegistrationModule<
        T extends Record<string, IPluginRegistration<any, any>>
    >(registrations: T) {
        const result: any = {}
        for (const registration of Object.values(registrations)) {
            result[registration.registerName] = registration.getRegister(this.packageName)
        }
        return result
    }

    private buildBlink(this: this) {
        const loader = this
        function append_shadow_input(this: unknown, original: (type: string, shadow: string, arg2?: string) => void, type: string, shadow: string, arg2?: string) {
            const shadowXML = new DOMParser().parseFromString(shadow, "text/xml")
            const { documentElement } = shadowXML
            const shadowType = documentElement.getAttribute("type")
            if (shadowType !== null) {
                if (loader.scopedBlocks.has(shadowType)) {
                    documentElement.setAttribute("type", loader.typeToScoped(shadowType))
                }
            }
            return original.call(this, type, documentElement.outerHTML, arg2)
        }
        function modifyThis(originalThis: any) {
            return new Proxy(originalThis, {
                get(target, p, receiver) {
                    if (p === "append_shadow_input") {
                        return append_shadow_input.bind(originalThis, target[p])
                    }
                    return Reflect.get(target, p, receiver)
                }
            })
        }
        return {
            Blink: {
                mainWorkspace: {
                    register_flyout_button(type: string, callback: () => any) {
                        type = loader.typeToScoped(type)
                        Blink.Blink.mainWorkspace.register_flyout_button(type, callback)
                    }
                },
                di_container: Blink.Blink.di_container,
                extensions: {
                    register_mutator(type: string, mutator: any) {
                        type = loader.typeToScoped(type)
                        Blink.Blink.extensions.register_mutator(type, {
                            updateShape_() {
                                return mutator.updateShape_?.apply(modifyThis(this), arguments)
                            },
                            domToMutation() {
                                return mutator.domToMutation?.apply(modifyThis(this), arguments)
                            },
                            mutationToDom() {
                                return mutator.mutationToDom?.apply(modifyThis(this), arguments)
                            }
                        })
                    }
                },
                Msg: Blink.Blink.Msg,
                version: Blink.Blink.version,
                define_blocks_with_json_array(jsonArray: any[]) {
                    Blink.Blink.define_blocks_with_json_array(jsonArray.map(loader.blockDefinitionToScoped.bind(loader)))
                },
                define_block_with_object(type: string, block_obj: any) {
                    loader.scopedBlocks.add(type)
                    const scopedType = loader.typeToScoped(type)
                    Blink.Blink.define_block_with_object(scopedType, block_obj)
                }
            }
        }
    }

    private blockDefinitionToScoped(this: this, definition: any) {
        this.scopedBlocks.add(definition.type)
        definition.type = this.typeToScoped(definition.type)
        if (definition.mutator) {
            definition.mutator = this.typeToScoped(definition.mutator)
        }
        return definition
    }

    public typeToScoped(this: this, type: string) {
        const scope = `plugin__${this.packageName}__`
        return type.includes(scope) ? type : (scope + type)
    }

    public idToScoped(this: this, type: string) {
        const scope = `plugin__${this.packageName.replace(/@/g, "").replace(/\//g, "__")}__`
        return type.includes(scope) ? type : (scope + type)
    }

    public async load(this: this): Promise<void> {
        const code = await this.assets.get("index.js")
        ;(await this.sandbox.compile(code)).run({ require: require.bind(null, this.requireMap) })
    }

    public async loadCoCoWidgetLoader(this: this): Promise<[CoCoWidgetLoaderConstructor, (value: string) => void]> {
        const code = await this.assets.get((await REGISTRATIONS.CoCoWidgetLoader.get(this.packageName)).path)
        let result
        function register(value: CoCoWidgetLoaderConstructor) {
            result = value
        }
        const [sandbox, widgetMarkResolve] = this.createWidgetSandbox()
        ;(await sandbox.compile(code)).run({ require: require.bind(null, Object.assign({
            "@oldsquaw-coco-next/plugin-sdk/coco-widget-loader": { register }
        }, this.requireMap)) })
        return [result!, widgetMarkResolve]
    }

    public async loadInternalWidget(this: this): Promise<[InternalWidgetLoaderConstructor, (value: string) => void]> {
        const code = await this.assets.get((await REGISTRATIONS.InternalWidgetLoader.get(this.packageName)).path)
        let result
        function register(value: InternalWidgetLoaderConstructor) {
            result = value
        }
        const [sandbox, widgetMarkResolve] = this.createWidgetSandbox()
        const loaderModules = Object.assign({
            "@oldsquaw-coco-next/plugin-sdk/internal-widget-loader": {
                register,
                createBlockSnippetSetter: createBlockSnippetSetter.bind(null, this),
                getWidgetNameLanguageId: (type: string) => getWidgetNameLanguageId(this.typeToScoped(type)),
                extendCustomWidgetMessage: (
                    { type, title }: { type: string, title: string },
                    localMessages: Record<Language.Language, Record<string, string>>
                ) => extendCustomWidgetMessage({ type: this.typeToScoped(type), title }, localMessages),
                addLines: (lines: ILine[], key: string) => addLines(
                    lines.map(({ lineLabel, text }) => ({ lineLabel: this.idToScoped(lineLabel), text })),
                    this.typeToScoped(key)
                ),
                lineTemplate: ({ widgetType, title, lineId }: { widgetType: string, title: string, lineId: string }) =>
                    lineTemplate({ widgetType: this.idToScoped(widgetType), title, lineId }),
                EditorConsole
            }
        }, this.requireMap)
        ;(await sandbox.compile(code)).run({ require: require.bind(null, loaderModules) })
        return [result!, widgetMarkResolve]
    }

    private createWidgetSandbox(this: this): [ISandbox, (value: string) => void] {
        let widgetMarkResolve: (value: string) => void
        const widgetMark = new Promise<string>((resolve) => { widgetMarkResolve = resolve })
        const sandboxConsole = createConsole({
            async interceptMessage(message) {
                if (message.label !== undefined) {
                    message.label = await widgetMark + " " + message.label
                } else {
                    message.data.unshift(await widgetMark)
                }
                return message
            }
        })
        const cratedElements = new WeakSet<Element>()
        const sandbox = createSandbox({ globals: incept({
            object: window,
            rewrite: {
                ...(this.globals as any),
                console: sandboxConsole,
                document: incept({
                    object: document,
                    rewrite: {
                        body: incept({
                            object: document.body,
                            rewrite: { appendChild: document.body.appendChild.bind(document.body) },
                            warn(p) { sandboxConsole.warn(`已拦截禁用的功能 document.body.${String(p)}`) }
                        }),
                        createElement(tagName: string, options?: ElementCreationOptions) {
                            const element = document.createElement(tagName, options)
                            cratedElements.add(element)
                            return element
                        },
                        createElementNS(namespace: string | null, qualifiedName: string, options?: string | ElementCreationOptions) {
                            const element = document.createElementNS(namespace, qualifiedName, options)
                            cratedElements.add(element)
                            return element as any
                        },
                        getElementById(elementId: string) {
                            const element = document.getElementById(elementId)
                            if (element !== null && cratedElements.has(element)) {
                                return element
                            }
                            return null
                        }
                    },
                    warn(p) { sandboxConsole.warn(`已拦截禁用的功能 document.${String(p)}`) }
                })
            },
            bypass: BYPASS_GLOBALS,
            warn(p) { sandboxConsole.warn(`已拦截禁用的功能 ${String(p)}`) }
        }) as any })
        return [sandbox, widgetMarkResolve!]
    }
}

const BYPASS_GLOBALS: (keyof typeof globalThis)[] = ["self", "globalThis", "window", "Function"]
