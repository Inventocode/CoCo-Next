# 内置控件对象结构

## Widget

控件对象。

### Widget.type

类型：`string`。

说明：控件类型，需全局唯一。

### Widget.icon

类型：`string`。

说明：控件图标，支持 HTTP 连接和内置图标。

### Widget.title

类型：`string`。

说明：控件标题消息 ID。在内置控件中，通常使用 `getWidgetNameLanguageId` 生成该消息 ID，并通过 `extendCustomWidgetMessage` 注册多语言文案。

### Widget.contentTextField

类型：`string`。

可选。

说明：让标题跟随指定属性变化。将该字段设为一个属性的 `key`，当该属性被编辑时，属性值会被自动设置为控件标题。如：文本控件的标题随文案变化。

### Widget.hasAnyWidget

类型：`boolean`。

可选。

说明：该控件是否有任意控件功能。如：添加按钮控件后，会出现任意按钮控件。

### Widget.previewAreaWidgetTitle

类型：`string`。

说明：预览区控件标题消息 ID，建议与 `title` 保持一致。

### Widget.component

类型：`Parameters<typeof React.createElement>[0] | CustomWidget.Widget`。

说明：控件组件。对内置控件而言是一个 React 组件，对自定义控件而言则是自定义控件实体。

### Widget.widget

类型：`object`。

说明：控件实例配置。

#### Widget.widget.size

类型：[`Size`](#size)。

说明：控件默认尺寸，不可见控件会忽略该字段。

#### Widget.widget.isGlobalWidget

类型：`boolean`。

说明：是否为全局控件。

#### Widget.widget.attributes

类型：`Record<string, any>`。

说明：控件的默认属性。

### Widget.editConfig

类型：<code>([EditConfig](#editconfig) | [EditConfig](#editconfig)[])[]</code>。

说明：控件属性编辑面板配置。

### Widget.childWidgetEditConfig

类型：<code>([EditConfig](#editconfig) | [EditConfig](#editconfig)[])[]</code>。

可选。

说明：作为子控件时的属性编辑面板配置，会覆盖 [editConfig](#widgeteditconfig)。例如：文本控件作为列表数据框的子控件时，会在面板中隐藏坐标、位置等属性。

### Widget.isInvisibleWidget

类型：`boolean`。

说明：是否为不可见控件。

### Widget.blockConfig

类型：[`BlockConfig`](#blockconfig)。

说明：积木配置。

## Size

可见控件的尺寸。

### Size.width

类型：`number`。

说明：宽度。

### Size.height

类型：`number`。

说明：高度。

## EditConfig

控件属性编辑面板配置。

### EditConfig.type

类型：`"Align" | "TextInput" | "InputNumber" | "Color" | "VisibleSwitch" | "DisabledSwitch" | "InputMode" | "InputSizeType" | "InputTextGroup" | "InputSettingGroup" | "InputBackground" | "Coordinate" | "Size" | "TextArea" | "FontFamily" | "BackgroundColor" | "HorizontalAlign" | "VerticalAlign" | "ButtonSizeType" | "ButtonTextGroup" | "ButtonIconGroup" | "ButtonBackground" | "ButtonMode" | "ChangeImage" | "WidgetTitle" | "Headline" | "Options" | "RadioMode" | "RadioSizeType" | "CheckboxSizeType" | "SliderDirection" | "SwitchMode" | "SwitchSizeType" | "SwitchBackground" | "SliderMode" | "SliderRange" | "NumberInputRow" | "DegreeInputRow" | "FlipInputRow" | "ScaleInputRow" | "StyleEditorSwitch" | "AudioChangeSoundFile" | "AudioVolume" | "AudioRate" | "LocalStorageFields" | "HttpBody" | "HttpHeader" | "HttpParams" | "ListNewDataSource" | "ListViewerDataSource" | "ListViewerStyleTemplate" | "OptionSwitch" | "PreviewImage" | "Select" | "HelpUrl" | "CloudDbList" | "AntSwitch" | "WidgetOpacity" | "TextWidgetTextGroup" | "TableData" | "RichTextEditor" | "NumberSlider" | "BrushDrawProcess" | "BrushPenColor" | "DictFields" | "TableFields" | "WarningFields" | "BluetoothConnect" | "AqaraAuth"`。

说明：编辑面板项的类型。

### EditConfig.key

类型：`string`。

可选。

说明：对应的属性键名。

### EditConfig.label

类型：`string`。

可选。

说明：编辑项的显示标签。

### EditConfig.addonAfter

类型：`string`。

可选。

说明：输入框后缀内容。

### EditConfig.sizeRange

类型：`[[number, number], [number, number]]`。

可选。

说明：尺寸范围，依次为宽度和高度的最小值与最大值。

### EditConfig.url

类型：`string`。

可选。

说明：控件的文档链接，`type` 为 `"HelpUrl"` 时生效。会在控件属性编辑面板下方显示“如何使用？”按钮，点击后跳转该链接。

### EditConfig.hasDisableOrVisible

类型：`boolean`。

可选。

说明：是否包含禁用和隐藏选项，`type` 为 `"WidgetTitle"` 时生效。为 `true` 时会在控件标题编辑框下显示禁用和隐藏按钮。

### EditConfig.dropdown

类型：`{ label: string, value: string }[]`。

可选。

说明：下拉选项列表，`type` 为 `"Select"` 或 `"AntSwitch"` 时生效。`label` 为选项显示文案，`value` 为选项值。

## BlockConfig

积木配置。

### BlockConfig.type

类型：`string`。

说明：积木类别类型，一般与控件 `type` 相同。

### BlockConfig.category

类型：`{ iconId: string, blocks: string }`。

说明：积木分类信息。`iconId` 为分类图标，通常与控件图标保持一致；`blocks` 为分类 ID，通常与控件类型保持一致。

### BlockConfig.getTemplate

类型：`(widgetId: string) => string[]`。

说明：获取积木模板，即积木盒中的积木。参数 `widgetId` 为控件实例 ID，返回积木模板字符串数组。

### BlockConfig.blockDeclareGroup

类型：[`IBlockDeclareGroup`](https://gitee.com/oldsquaw-coco-next/CoCo-Next/blob/main/src/editor/block/declare/group/interfaces.ts)。

说明：积木声明。

### BlockConfig.renameBlocksInfo

类型：`{ blocksList: string[], fieldName: string }`。

说明：重命名连带更新字段。`blocksList` 为重命名时要连带更新的积木列表，`fieldName` 为字段名。例如：对于控件积木，要把控件 ID 设为重命名连带更新字段。这样当控件被重命名时，积木的控件 ID 字段才会跟着更新。

### BlockConfig.topBlocks

类型：`string[]`。

说明：顶部积木列表。通常为事件类积木，生成代码时从这些积木开始。

### BlockConfig.categoryClass

类型：`{ text: string, iconId: string, blocks: any[] }`。

说明：分类信息，似乎没什么用。`text` 和 `blocks` 通常留空，`iconId` 通常留空或与控件图标 ID 保持一致。
