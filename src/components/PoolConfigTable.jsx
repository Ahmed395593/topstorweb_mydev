import React from 'react';

/**
 * One configuration table for both "New Pool" and "Pool expansion".
 *
 * Each row = one redundancy type (raid5, mirror, ...). A row offers every available size/disk-set choice in its
 * dropdown, and (create mode only) a "With cache" switch in the LAST column.
 *
 * props
 *   options          newraid map: { type: { size: details } }
 *   getOptionDetails (type, option) => { diskcount, hosts, othershosts }
 *   isRowVisible     (type, visibleOptions) => bool        extra row filter (default: show)
 *   selectedType / selectedSize                           current selection
 *   onSelect         (type, size)                         row or dropdown chosen
 *   sizeLabel        (sizeKey) => string                  text of a dropdown entry
 *   showCache        render the cache column (create only: the backend ignores cache on expansion)
 *   cacheByType      { type: bool }   onCacheChange(type, bool)
 *   markedCacheCount number of disks marked as cache (a row can only use cache when > 0)
 *   idPrefix         unique radio group name / ids
 */
const TH = 'border-b border-border px-3 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500';

const PoolConfigTable = ({
    options,
    getOptionDetails = (type, option) => option,
    isRowVisible = () => true,
    selectedType,
    selectedSize,
    onSelect,
    sizeLabel = (size) => `${parseFloat(size).toFixed(2)} GB`,
    sizeHeader = 'Usable (Est)',
    showCache = false,
    cacheByType = {},
    onCacheChange = () => {},
    markedCacheCount = 0,
    idPrefix = 'newraid',
    hideSingleDiskVolset = true, // create: a one-disk stripe is the "single" row; expansion of a stripe pool still needs it
    wizardId
}) => {
    const rows = Object.entries(options || {})
        .map(([type, opts]) => {
            const optionEntries = Object.entries(opts || {});
            const visibleOptions = type === 'volset' && hideSingleDiskVolset
                ? optionEntries.filter(([, option]) => getOptionDetails(type, option).diskcount !== 1)
                : optionEntries;
            return { type, visibleOptions };
        })
        .filter(({ type, visibleOptions }) => visibleOptions.length > 0 && isRowVisible(type, visibleOptions));

    if (rows.length === 0) {
        return <p className="px-3 py-8 text-center text-sm font-medium text-gray-500">No compatible disk groups are available</p>;
    }

    return (
        <table data-wizard-id={wizardId} className="w-full table-auto border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-surface-muted">
                <tr>
                    <th className={`${TH} text-center`}>Select</th>
                    <th className={TH}>Configuration</th>
                    <th className={TH}>Disks</th>
                    <th className={TH}>Eligible Nodes</th>
                    <th className={TH}>{sizeHeader}</th>
                    {showCache && <th className={`${TH} text-center`}>Cache</th>}
                </tr>
            </thead>
            <tbody className="divide-y divide-border">
                {rows.map(({ type, visibleOptions }) => {
                    const isSelected = selectedType === type;
                    const selectedOption = isSelected
                        ? visibleOptions.find(([size]) => size === selectedSize) || visibleOptions[0]
                        : visibleOptions[0];
                    const details = getOptionDetails(type, selectedOption[1]);
                    const eligibleNodes = [...new Set([...(details.hosts || []), ...(details.othershosts || [])])];
                    const withCache = !!cacheByType[type];
                    const cacheDisabled = markedCacheCount === 0;

                    return (
                        <tr
                            key={type}
                            onClick={() => onSelect(type, visibleOptions[0][0])}
                            className={`group cursor-pointer transition-colors ${isSelected ? 'bg-brand-50/60' : 'hover:bg-brand-50/40'}`}
                        >
                            <td className="px-3 py-2.5 text-center">
                                <input
                                    type="radio"
                                    name={idPrefix}
                                    id={`${idPrefix}_${type}`}
                                    checked={isSelected}
                                    readOnly
                                    className="pointer-events-none h-4 w-4 cursor-pointer border-gray-300 text-brand-600 transition-all focus:ring-0"
                                />
                            </td>
                            <td className="px-3 py-2.5">
                                <div className="flex flex-col">
                                    <span className="text-sm font-semibold text-gray-800">{type.toUpperCase()}</span>
                                    {(type === 'volset' || type === 'single') && (
                                        <span className="mt-0.5 text-xs font-semibold uppercase text-warning-700">No redundancy</span>
                                    )}
                                </div>
                            </td>
                            <td className="px-3 py-2.5 text-sm font-medium text-gray-700">{details.diskcount || '-'}</td>
                            <td className="max-w-[12rem] break-words px-3 py-2.5 text-xs font-medium text-gray-500">
                                {eligibleNodes.length > 0 ? eligibleNodes.join(', ') : 'Any available node'}
                            </td>
                            <td className="px-3 py-2.5">
                                <select
                                    value={isSelected ? selectedOption[0] : visibleOptions[0][0]}
                                    onChange={(e) => onSelect(type, e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    aria-label={`${type} size choice`}
                                    className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-brand-600 outline-none focus:ring-4 focus:ring-brand-100"
                                >
                                    {visibleOptions.map(([size]) => (
                                        <option key={size} value={size}>{sizeLabel(size)}</option>
                                    ))}
                                </select>
                            </td>
                            {showCache && (
                                <td className="px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                                    <label
                                        className={`inline-flex items-center ${cacheDisabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                                        title={cacheDisabled ? 'Right-click available disks to mark them as cache first' : `Use the ${markedCacheCount} marked disk(s) as cache`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={withCache && !cacheDisabled}
                                            disabled={cacheDisabled}
                                            onChange={(e) => {
                                                onCacheChange(type, e.target.checked);
                                                if (e.target.checked) onSelect(type, selectedType === type ? selectedSize : visibleOptions[0][0]);
                                            }}
                                            aria-label={`${type}: create with cache`}
                                            className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                                        />
                                    </label>
                                </td>
                            )}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
};

export default PoolConfigTable;
