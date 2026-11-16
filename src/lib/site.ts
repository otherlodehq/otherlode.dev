/** The address that handles early access requests and general mail. */
export const contactEmail = 'hello@otherlode.dev';

/** The page with the early access form. */
export const earlyAccessHref = '/early-access';

/** A mailto link for an early access request, with the subject filled in. */
export const earlyAccessMailto = `mailto:${contactEmail}?subject=${encodeURIComponent('Otherlode early access')}`;

/** The open source agent's repository. */
export const agentRepo = 'https://github.com/otherlodehq/otherlode-agent';

/** The open source collector's repository. */
export const collectorRepo = 'https://github.com/otherlodehq/otherlode-collector';

/** The agent release the site's examples download. */
export const agentVersion = '0.1.0';

/** The agent jar for `agentVersion` on Maven Central. */
export const agentJarUrl = `https://repo1.maven.org/maven2/dev/otherlode/otherlode-agent/${agentVersion}/otherlode-agent-${agentVersion}.jar`;
