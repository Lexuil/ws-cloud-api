import type { Data } from './data'

import { asData, asList, asText } from './data'

const VARIABLE = /\{\{\s*(\w+)\s*\}\}/g

function getVariables(text: string | undefined): string[] {
  return [...new Set([...(text ?? '').matchAll(VARIABLE)].map((match) => match[1]))]
}

function getComponent(template: Data, type: string): Data | undefined {
  return asList(template['components'])
    .map(asData)
    .find((component) => asText(component['type'])?.toUpperCase() === type)
}

/** Replaces the variables with their values, by name or by position. */
function fillVariables(text: string, parameters: unknown[]): string {
  const values = parameters.map(asData)
  return text.replaceAll(VARIABLE, (variable, name: string) => {
    const parameter =
      values.find((item) => item['parameter_name'] === name) ?? values.at(Number(name) - 1)
    return (
      asText(parameter?.['text']) ??
      asText(asData(parameter?.['currency'])['fallback_value']) ??
      asText(asData(parameter?.['date_time'])['fallback_value']) ??
      variable
    )
  })
}

function createTextParameters(content: string | undefined): Data[] {
  return getVariables(content).map((name) => {
    const text = name === '1' || name === 'name' ? 'Ana' : `value ${name}`
    return /^\d+$/.test(name)
      ? { text, type: 'text' }
      : { parameter_name: name, text, type: 'text' }
  })
}

/** Creates the components that a message needs to fill the variables of a template. */
function createMessageComponents(template: Data, mediaLink: string): Data[] {
  const header = getComponent(template, 'HEADER')
  const format = asText(header?.['format'])?.toLowerCase() ?? 'text'
  const headerParameters = ['image', 'video', 'document'].includes(format)
    ? [{ [format]: { link: mediaLink }, type: format }]
    : createTextParameters(asText(header?.['text']))
  const bodyParameters = createTextParameters(asText(getComponent(template, 'BODY')?.['text']))

  const buttons = asList(getComponent(template, 'BUTTONS')?.['buttons']).flatMap(
    (item, index): Data[] => {
      const button = asData(item)
      if (button['type'] === 'QUICK_REPLY') {
        const payload = asText(button['text'])?.toLowerCase().replaceAll(' ', '_') ?? 'payload'
        return [
          {
            index,
            parameters: [{ payload, type: 'payload' }],
            sub_type: 'quick_reply',
            type: 'button'
          }
        ]
      }
      return button['type'] === 'URL' && getVariables(asText(button['url'])).length > 0
        ? [{ index, parameters: [{ text: '1234', type: 'text' }], sub_type: 'url', type: 'button' }]
        : []
    }
  )

  return [
    ...(headerParameters.length > 0 ? [{ parameters: headerParameters, type: 'header' }] : []),
    ...(bodyParameters.length > 0 ? [{ parameters: bodyParameters, type: 'body' }] : []),
    ...buttons
  ]
}

export { createMessageComponents, fillVariables, getComponent, getVariables }
