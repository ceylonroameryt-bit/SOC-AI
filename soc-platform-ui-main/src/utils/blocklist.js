const mask = bits => [24, 16, 8, 0].map(shift => ((bits ? (0xffffffff << (32 - bits)) >>> 0 : 0) >>> shift) & 255).join('.');
const split = address => { const [ip, bits = '32'] = address.split('/'); return { ip, mask: mask(Number(bits)) }; };
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

export const FORMATS = {
    plain: { label: 'Plain list', note: 'One address or range per line.', build: ips => ips },
    fortigate: {
        label: 'FortiGate',
        note: 'Creates address groups named TacticLens-Block-1, -2 and so on. Nothing is blocked until you add them to a deny policy.',
        build: ips => [
            'config firewall address',
            ...ips.flatMap(a => [`    edit "TL-${a}"`, `        set subnet ${split(a).ip} ${split(a).mask}`, '    next']),
            'end',
            'config firewall addrgrp',
            ...chunks(ips, 250).flatMap((c, i) => [`    edit "TacticLens-Block-${i + 1}"`, `        set member ${c.map(a => `"TL-${a}"`).join(' ')}`, '    next']),
            'end'
        ]
    },
    cisco: {
        label: 'Cisco ASA',
        note: 'Run in configuration mode. Creates the object group TACTICLENS_BLOCK. Nothing is blocked until you add it to an access list.',
        build: ips => ['object-group network TACTICLENS_BLOCK', ...ips.map(a => {
            const s = split(a);
            return s.mask === '255.255.255.255' ? ` network-object host ${s.ip}` : ` network-object ${s.ip} ${s.mask}`;
        })]
    },
    linux: {
        label: 'Linux (ipset)',
        note: 'Run as root. This blocks traffic to and from these addresses straight away, until the next restart.',
        build: ips => [
            'ipset create tacticlens_block hash:net -exist',
            ...ips.map(a => `ipset add tacticlens_block ${a} -exist`),
            'iptables -C INPUT -m set --match-set tacticlens_block src -j DROP 2>/dev/null || iptables -I INPUT -m set --match-set tacticlens_block src -j DROP',
            'iptables -C OUTPUT -m set --match-set tacticlens_block dst -j DROP 2>/dev/null || iptables -I OUTPUT -m set --match-set tacticlens_block dst -j DROP'
        ]
    },
    windows: {
        label: 'Windows Firewall',
        note: 'Run in PowerShell as administrator. This blocks traffic to and from these addresses straight away.',
        build: ips => [
            "Remove-NetFirewallRule -Group 'TacticLens block list' -ErrorAction SilentlyContinue",
            ...chunks(ips, 500).flatMap((c, i) => [
                `$ips = ${c.map(a => `'${a}'`).join(',')}`,
                ...['Inbound', 'Outbound'].map(d => `New-NetFirewallRule -DisplayName 'TacticLens block ${d} ${i + 1}' -Group 'TacticLens block list' -Direction ${d} -Action Block -RemoteAddress $ips | Out-Null`)
            ])
        ]
    }
};

export const buildBlocklist = (format, addresses) => FORMATS[format].build([...new Set(addresses)]).join('\n') + '\n';
