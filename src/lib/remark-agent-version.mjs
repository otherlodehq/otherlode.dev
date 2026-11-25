const token = '{{agentVersion}}';
const startDocs = /[\\/]src[\\/]content[\\/]docs[\\/]start[\\/]/;

/**
 * Replaces `{{agentVersion}}` with `options.agentVersion` in the Markdown
 * body of a page under `src/content/docs/start/`. Front matter and every
 * other page keep the token as written.
 */
export default function remarkAgentVersion({ agentVersion }) {
  return (tree, file) => {
    if (!startDocs.test(file?.path ?? '')) return;
    const visit = (node) => {
      if (typeof node.value === 'string') node.value = node.value.replaceAll(token, agentVersion);
      if (typeof node.url === 'string') node.url = node.url.replaceAll(token, agentVersion);
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}
