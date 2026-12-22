# IELTS Speaking test room

A speaking practice app: 82 Part 1 topics, 103 cue cards with sample answers, a mock examiner, band estimates with evidence, a progress dashboard, review cards and open conversation with AI. All questions and sample answers are original.

Plain HTML, CSS and JavaScript, plus one serverless function (`api/ask.mjs`) that talks to Claude.

## Turn on the AI

Without these, topics, sample answers and saving work, but marking, feedback and conversation do not. In Vercel, open the project's Settings > Environment Variables, add them, then redeploy.

| Name | Value |
|---|---|
| `ANTHROPIC_API_KEY` | A key from the Claude Console. Usage is billed to its owner, so set a spending limit there. |
| `ACCESS_CODE` | A long code you choose. People type it once in Goals. |
| `CLAUDE_MODEL` | Optional. Defaults to `claude-opus-5-6`. |

Never commit a key to this repository.

## Privacy

Practice history stays in each person's browser. Answers are sent to Claude for marking. Speech recognition is done by the browser, and some browsers send audio to their maker to do it.
