import { describe, expect, it } from 'vitest';
import remarkAgentVersion from './remark-agent-version.mjs';

const startPage = { path: '/repo/src/content/docs/start/quickstart.md' };
const releasePage = { path: '/repo/src/content/docs/agent/v0.1.0/attach.md' };

const run = (tree: object, file: { path: string }) => {
  remarkAgentVersion({ agentVersion: '9.8.7' })(tree, file);
  return tree;
};

describe('remarkAgentVersion', () => {
  it('replaces the token in code blocks, inline code, text and link addresses on a start page', () => {
    const tree = run(
      {
        type: 'root',
        children: [
          { type: 'code', lang: 'bash', value: 'curl -fLO .../{{agentVersion}}/otherlode-agent-{{agentVersion}}.jar' },
          {
            type: 'paragraph',
            children: [
              { type: 'text', value: 'Agent {{agentVersion}} ' },
              { type: 'inlineCode', value: 'otherlode-agent-{{agentVersion}}.jar' },
              { type: 'link', url: '/x/{{agentVersion}}', children: [{ type: 'text', value: 'jar' }] },
            ],
          },
        ],
      },
      startPage,
    );
    expect(tree).toEqual({
      type: 'root',
      children: [
        { type: 'code', lang: 'bash', value: 'curl -fLO .../9.8.7/otherlode-agent-9.8.7.jar' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', value: 'Agent 9.8.7 ' },
            { type: 'inlineCode', value: 'otherlode-agent-9.8.7.jar' },
            { type: 'link', url: '/x/9.8.7', children: [{ type: 'text', value: 'jar' }] },
          ],
        },
      ],
    });
  });

  it('leaves a release page as it is', () => {
    const page = { type: 'root', children: [{ type: 'code', value: 'otherlode-agent-{{agentVersion}}.jar' }] };
    expect(run(structuredClone(page), releasePage)).toEqual(page);
  });

  it('leaves a start page without the token as it is', () => {
    const page = { type: 'root', children: [{ type: 'code', value: 'java -javaagent:otherlode-agent-0.1.0.jar' }] };
    expect(run(structuredClone(page), startPage)).toEqual(page);
  });
});
