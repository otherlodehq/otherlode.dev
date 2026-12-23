/** The address that handles early access requests and general mail. */
export const contactEmail = 'hello@otherlode.dev';

/** The page with the early access form. */
export const earlyAccessHref = '/early-access';

/** A mailto link for an early access request, with the subject filled in. */
export const earlyAccessMailto = `mailto:${contactEmail}?subject=${encodeURIComponent('Otherlode early access')}`;

/** The path that redirects to the open source agent's repository. */
export const agentRepo = '/source/agent';

/** The path that redirects to the open source collector's repository. */
export const collectorRepo = '/source/collector';

/** The agent release the site's examples download. */
export const agentVersion = '0.1.2';

/** The agent jar for `agentVersion` on Maven Central. */
export const agentJarUrl = `https://repo1.maven.org/maven2/dev/otherlode/otherlode-agent/${agentVersion}/otherlode-agent-${agentVersion}.jar`;
