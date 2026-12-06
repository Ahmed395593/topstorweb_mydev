import React, { useState } from 'react';
import { ChevronDown, HardDrive, Server } from 'lucide-react';
import DiskIcon from './DiskIcon';

// Layout thresholds. The view adapts to how many disks / nodes there are:
//   few disks, few nodes -> every node open, full disk icons
//   many disks or nodes  -> node cards start collapsed, a node with many disks shows compact chips
const DENSE_TOTAL_DISKS = 24;
const DENSE_NODE_COUNT = 3;
const COMPACT_DISKS_PER_NODE = 12;

const fmtGb = (n) => `${parseFloat(n).toFixed(1)} GB`;

const sizeGroups = (diskIds, disks) => {
    const groups = {};
    diskIds.forEach(id => {
        const key = fmtGb(disks[id]?.size || 0);
        groups[key] = (groups[key] || 0) + 1;
    });
    return Object.entries(groups).sort((a, b) => parseFloat(b[0]) - parseFloat(a[0]));
};

const AvailableDisks = ({ disksByNode, disks, cacheDisks, onContextMenu }) => {
    const nodes = Object.keys(disksByNode).sort((a, b) => a.localeCompare(b));
    const totalDisks = nodes.reduce((n, node) => n + disksByNode[node].length, 0);
    const dense = totalDisks > DENSE_TOTAL_DISKS || nodes.length > DENSE_NODE_COUNT;
    const [openMap, setOpenMap] = useState({});
    const isOpen = (node) => (node in openMap ? openMap[node] : !dense);
    const setAll = (value) => setOpenMap(Object.fromEntries(nodes.map(n => [n, value])));

    if (totalDisks === 0) {
        return (
            <div className="py-12 text-center">
                <HardDrive size={40} className="mx-auto mb-4 text-gray-300" />
                <p className="text-sm font-medium text-gray-500">No available disks found</p>
            </div>
        );
    }

    // one node fills the row; two nodes split it; three or more flow into 2 / 3 columns
    const columns = nodes.length === 1
        ? 'grid-cols-1'
        : nodes.length === 2
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

    return (
        <div>
            <div className="mb-3 flex items-center justify-between text-xs text-gray-500">
                <span>
                    <span className="font-semibold text-gray-800">{totalDisks}</span> {totalDisks === 1 ? 'disk' : 'disks'} on{' '}
                    <span className="font-semibold text-gray-800">{nodes.length}</span> {nodes.length === 1 ? 'node' : 'nodes'}
                </span>
                {nodes.length > 1 && (
                    <span className="flex gap-3">
                        <button type="button" onClick={() => setAll(true)} className="font-medium text-brand-600 hover:underline">Expand all</button>
                        <button type="button" onClick={() => setAll(false)} className="font-medium text-brand-600 hover:underline">Collapse all</button>
                    </span>
                )}
            </div>

            <div className={`grid items-start gap-3 ${columns}`}>
                {nodes.map(node => {
                    const diskIds = disksByNode[node];
                    const open = isOpen(node);
                    const compact = diskIds.length > COMPACT_DISKS_PER_NODE;
                    const cacheCount = diskIds.filter(id => cacheDisks.includes(id)).length;
                    const totalGb = diskIds.reduce((sum, id) => sum + parseFloat(disks[id]?.size || 0), 0);

                    return (
                        <section key={node} className="rounded-lg border border-border bg-surface">
                            <button
                                type="button"
                                aria-expanded={open}
                                onClick={() => setOpenMap(m => ({ ...m, [node]: !open }))}
                                className="flex w-full items-center gap-3 p-4 text-left"
                            >
                                <ChevronDown size={16} className={`flex-shrink-0 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
                                <Server size={14} className="flex-shrink-0 text-brand-600" />
                                <div className="min-w-0 flex-1">
                                    <h4 className="truncate text-sm font-semibold text-gray-800">{node}</h4>
                                    <p className="mt-0.5 truncate text-xs text-gray-500">
                                        {sizeGroups(diskIds, disks).map(([size, n]) => `${n} × ${size}`).join(' · ')}
                                        {' — '}{fmtGb(totalGb)} total
                                    </p>
                                </div>
                                {cacheCount > 0 && (
                                    <span className="rounded-full bg-warning-50 px-2 py-1 text-xs font-semibold text-warning-700">{cacheCount} cache</span>
                                )}
                                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                                    {diskIds.length} {diskIds.length === 1 ? 'disk' : 'disks'}
                                </span>
                            </button>

                            {open && (
                                <div className="border-t border-border p-4">
                                    <div className={`max-h-[320px] overflow-y-auto pr-1 custom-scrollbar ${compact
                                        ? 'grid grid-cols-2 gap-1 sm:grid-cols-3 xl:grid-cols-4'
                                        : 'grid grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-8'}`}>
                                        {diskIds.map(diskId => (
                                            <DiskIcon
                                                key={diskId}
                                                diskId={diskId}
                                                data={disks[diskId]}
                                                isCache={cacheDisks.includes(diskId)}
                                                onContextMenu={onContextMenu}
                                                displaySize={compact ? 'compact' : 'default'}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

export default AvailableDisks;
