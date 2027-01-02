---
sidebar_position: 5
---

# 自定义控件加载器

添加版本：1.23.6。

CoCo Next 插件可以添加自定义控件加载器来加载更多自定义控件。加载器相当于一个预处理程序，可以把自定义控件转换为 CoCo Next 支持的格式。

## 一、注册

### 1. 类型

自定义加载器分为两类：基于 CoCo 自定义控件和基于内置控件。

基于 CoCo 自定义控件的加载器，需要将自定义控件转换为 CoCo 自定义控件；基于内置控件的加载器，需要将控件转换为内置控件。

两种加载器分别通过 `registerCoCoWidgetLoader` 和 `registerInternalWidgetLoader` 在入口文件中注册。如：

```ts
import { registerCoCoWidgetLoader } from "@oldsquaw-coco-next/plugin-sdk"

registerCoCoWidgetLoader({
    widgetTypeName: "CoCoKit 控件",
    path: "loader.js"
})
```

### 2. 字段说明

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| widgetTypeName | `string` | 加载的控件的类型名称，如：CoCo 控件、CoCoKit 控件。 |
| path | `string` | 控件加载器的路径，相对于资源根目录。 |
| preprocess? | `boolean \| { jsx?: boolean, esModule?: boolean }` | 对代码进行预处理，将特殊语法转换为普通代码。为布尔值时表示启用/禁用全部转换。默认只转换 JSX。 |

## 二、加载器实体

### 1. 创建实体文件和配置

在 `src` 目录中创建文件 `loader.ts`（若不使用 TypeScript，则为 `loader.js`）。

在 `rspack.config.js` 中添加相应的配置：

```ts
entry: {
    // 插件入口文件
    "index": path.resolve(__dirname, "src", "index"),
    // 控件加载器
    "loader": path.resolve(__dirname, "src", "loader")
},
```

### 2.1 CoCo 控件加载器

在 `loader.ts` 文件中，需要通过调用 `@oldsquaw-coco-next/plugin-sdk/coco-widget-loader` 模块中的的 `register` 来注册加载器实体：

```ts
import { ICoCoWidgetLoader, register } from "@oldsquaw-coco-next/plugin-sdk/coco-widget-loader"

register(class implements ICoCoWidgetLoader {
    public run
    public constructor(code: string) {
        this.run = new Function(
            "require", "exports", "InvisibleWidget", "VisibleWidget", "React", code
        ) as ICoCoWidgetLoader["run"]
    }
})
```

加载器实体是一个实现了 `ICoCoWidgetLoader` 接口的类。加载器需要在 `run` 方法中执行控件。

:::tip
按照 CoCo 的自定义控件实现，控件在被加载时会运行两次：第一次用来收集依赖，此时 `require` 会返回 `undefined`；第二次才是正式运行。相应地，加载器的 `run` 方法也会被调用两次。
:::

:::tip
`run` 方法可以返回 `Promise`，CoCo Next 会等待 `Promise` 完成。
:::

### 2.2 内置控件加载器

:::tip
内置控件加载器在 1.23.6 版本即可使用，但是直到 1.23.10 版本功能才比较完善。
:::

#### (1) 基本流程

##### ① 注册加载器类

基于内置控件的加载器需要在 `loader.ts` 文件中，通过调用 `@oldsquaw-coco-next/plugin-sdk/internal-widget-loader` 模块中的 `register` 来注册加载器实体：

```ts
import { register } from "@oldsquaw-coco-next/plugin-sdk/internal-widget-loader"
import type { IInternalLoader } from "@oldsquaw-coco-next/plugin-sdk/internal-widget-loader"
import type * as Internal from "@oldsquaw-coco-next/plugin-sdk/internal-widget-loader"

register(class implements IInternalLoader {

    public constructor(public readonly code: string) {}

    public async run(global: { React: typeof React }): Internal.Widget | Promise<Internal.Widget> {
        // ...
    }

    public createInstance(widget: { id: string, type: string, attributes: Record<string, any> }): void {
        // ...
    }
})
```

##### ② 实现相关方法

加载器实体是一个实现了 `IInternalLoader` 接口的类。该类需要加载器需要实现 `run` 和 `createInstance` 方法。

`run` 方法用于将控件代码转换为内置控件，并返回 [`Internal.Widget`](/docs/tech/coco/internal-widget#widget) 对象。`run` 方法接收一个参数 `global`，其中包含 `React` 对象。

:::tip
与基于 CoCo 自定义控件的加载器不同，基于内置控件的加载器通常只会执行一遍 `run` 方法。
:::

`createInstance` 方法在创建控件实例时被调用，如果控件不需要创建实例，可以不实现该方法。

##### ③ 注册积木信息

###### Ⅰ. 基本结构

[`BlockConfig.blockDeclareGroup`](/docs/tech/coco/internal-widget#blockconfigblockdeclaregroup) 字段可用于定义积木。

该字段为对象类型，包含以下四个回调函数：

```ts
interface IBlockDeclareGroup {
    setBlockGroupProfile(manager: BlockProfileManager, Blink: typeof Blink_0, dropdownField): void
    setBlockGroupSnippet?(manager: BlockSnippetManager): void
    setBlockGroupXML?(manager: BlockXMLManager, Blink: typeof Blink_0): void
    setBlockGroupExtra?(Blink: typeof Blink_0, dropdownField): void
}
```

`setBlockGroupProfile` 用于定义积木，在内置控件中，通常使用 `manager.insertBlockProfile` 方法，但是该方法在内置控件加载器中使用无效。内置控件加载器建议使用 `Blink.define_blocks_with_json_array` 方法。

关于积木定义的编写，目前并没有充分的文档，建议参考已有积木的定义编写。可以在 CoCo Next 的代码库中搜索 `setBlockGroupProfile` 来查找已有积木定义。

`setBlockGroupSnippet` 用于将积木转换为可执行的 JavaScript 代码。内置控件通常会自行编写 `setBlockGroupSnippet` 来生成 JavaScript，但是，出于安全考虑，在内置控件加载器中不能这么做。

:::info
直接让插件生成可执行的代码是不安全的。为了保证安全性，插件必须通过该生成器生成有限制的的代码。

目前仅支持标识符（用于回调函数的参数）和调用控件加载器中的方法。

暂时没有其他更好的方案。考虑过的方案有：

1. 将插件生成的代码放到沙箱中运行。该方案的问题在于难以区分“插件生成的代码”。

例如：插件生成了一段函数调用代码，该函数调用的参数可能来自其他积木，但仅根据插件返回的结果，无法判断这些参数是由插件自身生成的还是来自其他积木。
:::

内置控件加载器应当使用 [`createBlockSnippetSetter`](#createblocksnippetsetter) 来创建，详情请参考下文 API 部分对该方法的介绍。

:::warning
每个插件所注册的积木信息都是相互隔离的，插件不能使用其他插件注册的积木。
:::

###### Ⅱ. 例子

以下例子中，`type` 为控件类型（如 `"example"`），控件标题、图标等非关键内容均已省略。`loader.ts` 的基本结构见前文，例子中仅给出 `blockDeclareGroup` 部分。

ⅰ. 自定义方法及参数

定义一个“设置文本”积木，包含控件选择字段和文本输入插槽，执行时调用加载器的 `setText` 方法。

```ts
const blockDeclareGroup = {
    setBlockGroupProfile: () => {
        Blink.define_blocks_with_json_array([
            {
                type: "example__set_text",
                message0: "设置文本 %1",
                args0: [
                    { type: "input_value", name: "TEXT", check: "String" }
                ],
                previousStatement: true,
                nextStatement: true
            }
        ])
    },
    setBlockGroupSnippet: createBlockSnippetSetter(type, {
        "example__set_text": {
            type: "method",
            key: "setText",
            semicolon: true,
            args: [
                { type: "value", id: "TEXT" }
            ]
        }
    })
}
```

生成的代码形如：

```js
CocoExtension.callInternalLoadersMethod("example","setText",<TEXT 的代码>);
```

加载器类中对应的方法实现：

```ts
// IInternalLoader 实现类
public async setText(text: string) {
    // 设置控件文本
}
```

ⅱ. 事件回调及参数

定义一个“当收到消息时”事件积木，消息内容作为回调参数；积木盒中还需一个参数积木，供用户在回调体内引用该参数。

```ts
const blockDeclareGroup = {
    setBlockGroupProfile: () => {
        Blink.define_blocks_with_json_array([
            {
                type: "example__on_message",
                message0: "%1 当收到消息时 %2 消息内容 %3 %4 %5",
                args0: [
                    {
                        type: "field_icon",
                        alt: "*",
                        src: "https://example.com/icon.png",
                        is_head: true
                    },
                    {
                        type: "field_coco_dropdown",
                        name: "TYPE",
                        advancedOptions: [
                            { text: "文本", value: "text" },
                            { text: "图片", value: "image" }
                        ]
                    },
                    {
                        type: "input_value",
                        name: "CONTENT",
                        check: "String"
                    },
                    {
                        type: "input_dummy",
                        align: "CENTRE"
                    },
                    {
                        type: "input_statement",
                        name: "DO",
                        provided_context: "example__on_message"
                    }
                ]
            },
            {
                type: "example__param_content",
                message0: "消息内容",
                args0: [],
                output: "String",
                required_context: "example__on_message",
                extensions: ["param_block"]
            }
        ])
    },
    setBlockGroupSnippet: createBlockSnippetSetter(type, {
        "example__on_message": {
            type: "method",
            key: "onMessage",
            semicolon: true,
            args: [
                { type: "field", id: "TYPE" },
                { type: "statement", id: "DO", params: ["CONTENT"] }
            ]
        },
        "example__param_content": {
            type: "param",
            name: "CONTENT"
        }
    })
}
```

说明：

- 事件积木的 `CONTENT` 输入插槽的值会作为回调函数的参数传入（`params: ["CONTENT"]`）。

- `example__param_content` 参数积木（`type: "param"`）生成标识符，用户将其放入 `DO` 语句块中即可引用消息内容。

- `field` 类型参数（`TYPE`）的值在事件注册时即被固化，作为调用加载器方法的普通参数传入。

生成的代码形如：

```js
CocoExtension.callInternalLoadersMethod("example","onMessage",<TYPE 的值>,(<CONTENT 的代码>) => {
    <DO 语句块内容>
});
```

加载器类中对应的实现（如通过 `addEventListener` 注册事件监听，事件触发时执行回调）：

```ts
// IInternalLoader 实现类
public async onMessage(type: string, listener: (content: string) => void) {
    // 注册消息监听，收到消息时调用 listener(content)
}
```

#### (2) 提供的 API

以下 API 均从 `@oldsquaw-coco-next/plugin-sdk/internal-widget-loader` 导入。

##### createBlockSnippetSetter

`createBlockSnippetSetter` 用于为控件积木创建代码生成器（即 `blockDeclareGroup.setBlockGroupSnippet`）。目前支持两种形式的代码：

1. **回调函数参数标识符**（`type: "param"`）：生成一个标识符，用于事件回调的参数。

2. **调用控件加载器中的方法**（`type: "method"`）：生成对 `CocoExtension.callInternalLoadersMethod` 的调用，最终调用到实现了 `IInternalLoader` 接口的类中的对应方法。

```ts
createBlockSnippetSetter(
    type: string,                         // 控件类型
    infos: Record<string, IGenerateInfo>  // 积木类型到代码片段的映射
)
```

调用后会返回一个可赋给 `blockDeclareGroup.setBlockGroupSnippet` 的函数。

相关类型字段如下：

###### IGenerateInfo

代码片段描述，为 `IParam | IMethodCall` 之一：

IParam

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| type | `"param"` | 参数片段类型，用于回调函数参数。 |
| name | `string` | 参数名，生成对应的标识符，用于回调函数参数。 |

IMethodCall

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| type | `"method"` | 方法片段类型。 |
| key | `string` | 要调用的加载器方法名。 |
| await | `boolean` | 是否异步调用，为 `true` 时生成 `await ...` 表达式，可以等待 Promise 结束。 |
| semicolon | `boolean` | 为 `true` 时生成以分号结尾的语句；否则生成表达式。 |
| args | `IMethodArgument[] \| (() => Generator<IMethodArgument, void, boolean>)` | 参数列表，支持数组或生成器函数。 |

###### IMethodArgument

| type | 说明 | 附加字段 |
| --- | --- | --- |
| `"json"` | 固定 JSON 值 | `value: unknown` |
| `"field"` | 积木字段值 | `id: string`，`special?: "variable"`（为 `"variable"` 时按变量读取，生成 `Coco.getVariableValue(...)`，可用于获取变量） |
| `"value"` | 输入插槽中的值积木代码 | `id: string` |
| `"statement"` | 语句块内容，生成箭头函数 `(args) => { ... }`，参数为语句块中对应插槽的值 | `id: string`，`params: string[] \| (() => Generator<string, void, boolean>)` |

:::tip
`args` 使用生成器函数时，如果 `yield` 返回 `false`，表示该参数不存在。

这可用于变长参数：生成器可以不断增加参数编号，当参数不存在时停止。
:::

##### getWidgetNameLanguageId

添加版本：1.23.10。

```ts
declare function getWidgetNameLanguageId(type: string): string
```

根据控件类型生成控件标题的消息 ID，用作 [`Internal.Widget`](/docs/tech/coco/internal-widget#widget) 的 [`title`](/docs/tech/coco/internal-widget#widgettitle)。

##### extendCustomWidgetMessage

添加版本：1.23.10。

```ts
declare function extendCustomWidgetMessage(
    types: { type: string, title: string },
    messages: Record<locale, Record<string, string>>
): void

```
为自定义控件注册多语言文案。`types.type` 为控件类型，`types.title` 为标题 ID；`messages` 以语言为键（如 `"zh-CN"`），值为 ID 到实际文案的映射。

例如：

```ts
extendCustomWidgetMessage({
    type: "example",
    title: "title"
}, {
    "zh-CN": {
        title: "示例控件"
    }
})
```

#### lineTemplate

添加版本：1.23.10。

```ts
declare function lineTemplate(options: { widgetType: string, title: string, lineId: string }): string
```

生成积木盒中的分隔线（标签行）模板 XML，用于在积木盒内插入一段带标题的分组线。`widgetType` 为控件类型，`title` 为该行的显示文案，`lineId` 为该行的唯一标识。

#### addLines

添加版本：1.23.10。

```ts
declare function addLines(lines: ILine[], key: string): void
```

`ILine` 字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| lineLabel | `string` | ID |
| text | `string` | 显示文案 |

##### EditorConsole

添加版本：1.23.10。

```ts
declare const EditorConsole: {
    widgetLog(info: IConsoleMessage)
    widgetWarn(info: IConsoleMessage)
    widgetError(info: IConsoleMessage)
}
```

向编辑器控制台输出控件日志，分为日志、警告、错误三种级别。`IConsoleMessage` 字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| widgetId | `string` | 控件实例 ID，需要与 `createInstance` 中提供的保持一致。 |
| widgetType | `string` | 控件类型，需要与 `createInstance` 中提供的保持一致。 |
| blockId | `string` | 触发日志的积木 ID，留空即可，内部代码会自动填充。 |
| screenId | `string` | 屏幕对象 ID，留空即可，内部代码会自动填充。 |
| message | `string` | 日志内容。 |

#### (3) 提供的模块

- `@oldsquaw-coco-next/plugin-sdk/blink`
- `@oldsquaw-coco-next/plugin-sdk/blink/dist/core/di`

#### (4) 示例插件

内置控件整体比较复杂，可以参考 [CUE 加载器](https://gitee.com/oldsquaw-coco-next/plugin__cue-loader/blob/main/src/loader.ts) 插件来了解完整的内置控件加载器。

### 3. 注意事项

**每个控件**的加载器都会在独立的沙箱中运行。也就是说，每个控件的加载器以及插件的入口程序都是**相互隔离**的。
