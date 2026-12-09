// Steps of the configuration wizard. Each step is one UI action on the Node Status page.
// `target` is the real element the user should act on next: a bare word is looked up as
// `[data-confwizard-id="word"]`, anything starting with #, . or [ is used as a CSS selector as-is.

export const CONF_ROUTE = '';

export const CONF_STEPS = [
    { text: 'Select this node from the Running Nodes list so its fields become editable', target: 'node-tile' },
    { text: 'Set the node’s IP address', target: '#IPAddress' },
    { text: 'Set the cluster IP address', target: '#Mgmt' },
    { text: 'Set the time zone', target: '#TZ' },
    { text: 'Click Update Node to apply these settings', target: '#readysubmit' },
    { text: 'To add a second node, select it from the Discovered Nodes list (otherwise click Finish)', target: 'discovered-node-tile' },
    { text: 'If its IP address needs to change before joining, set it here, otherwise just continue', target: '#DiscoveredIPAddress' },
    { text: 'Click Update and Add to Cluster to join it', target: '#updateAndJoinBtn' },
];
