// Thin wrapper around the Anthropic SDK for structured (Zod-validated) JSON output.
//
// Server-side refusal fallbacks are enabled (`fallbacks: "default"`): if the primary
// model declines a request, the API re-runs it on a fallback model inside the same call.

import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';

let client;
export const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
const EFFORT = process.env.CLAUDE_EFFORT || 'medium';

export async function structured({ system, prompt, schema, maxTokens = 16000 }) {
  client ??= new Anthropic();
  try {
    const res = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: EFFORT, format: betaZodOutputFormat(schema) },
      system,
      messages: [{ role: 'user', content: prompt }],
    });
    if (res.stop_reason === 'refusal') throw new Error(`Model declined: ${res.stop_details?.category ?? 'unknown'}`);
    if (res.stop_reason === 'max_tokens') throw new Error('Output truncated (max_tokens).');
    if (!res.parsed_output) throw new Error('Structured output could not be parsed.');
    return res.parsed_output;
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) throw new Error(`Claude rate limited: ${error.message}`);
    if (error instanceof Anthropic.AuthenticationError) throw new Error('Claude authentication failed — set ANTHROPIC_API_KEY or run `ant auth login`.');
    if (error instanceof Anthropic.APIError) throw new Error(`Claude API error ${error.status}: ${error.message}`);
    throw error;
  }
}
