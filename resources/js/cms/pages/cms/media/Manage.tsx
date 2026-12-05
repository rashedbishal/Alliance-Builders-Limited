import { useState } from 'react';
import type { ManageColumn, Paginated } from '@/cms/components/ManageList';
import {
    BackToList,
    ConfirmDeleteModal,
    EditItemMissing,
    ManageHeader,
    ManagePagination,
    ManageTable,
    ManageToolbar,
    RowActions,
    useDeleteConfirm,
    useManageQuery,
} from '@/cms/components/ManageList';
import MediaEditForm from '@/cms/components/media/MediaEditForm';
import CMSLayout from '@/cms/layouts/CMSLayout';
import type { MediaCoverage } from '@/cms/types/cms';

interface Props {
    mediaItems: Paginated<MediaCoverage>;
    filters: { search: string; edit: number | null };
    editing: MediaCoverage | null;
}

const mediaIcons: Record<string, string> = {
    newspaper: '📰',
    online_portal: '🌐',
    television: '📺',
    magazine: '📖',
    blog: '✍️',
};

const formatType = (t: string) =>
    t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function MediaManage({ mediaItems, filters, editing }: Props) {
    const query = useManageQuery('media-manage', {
        search: filters.search,
        page: mediaItems.current_page,
        edit: filters.edit,
    });
    // Bumped after a save so the form remounts with the saved data.
    const [formVersion, setFormVersion] = useState(0);
    const remove = useDeleteConfirm<MediaCoverage>('destroy-media', (m) => ({
        media_item_id: m.id,
    }));

    const columns: ManageColumn<MediaCoverage>[] = [
        {
            label: '',
            width: 80,
            render: (m) =>
                m.image?.path ? (
                    <img
                        className="manage-thumb"
                        src={m.image.path}
                        alt=""
                        loading="lazy"
                    />
                ) : (
                    <div className="manage-thumb-empty">
                        {mediaIcons[m.media_type] ?? '📄'}
                    </div>
                ),
        },
        {
            label: 'Title',
            render: (m) => (
                <>
                    <div className="manage-primary">{m.media_title}</div>
                    {m.news_hyperlink && (
                        <a
                            href={m.news_hyperlink}
                            target="_blank"
                            rel="noreferrer"
                            className="manage-sub"
                            title={m.news_hyperlink}
                            style={{
                                display: 'block',
                                maxWidth: 360,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                color: 'var(--muted)',
                            }}
                        >
                            🔗 {m.news_hyperlink}
                        </a>
                    )}
                </>
            ),
        },
        {
            label: 'Type',
            render: (m) =>
                m.media_type ? (
                    <span className="badge">{formatType(m.media_type)}</span>
                ) : (
                    '—'
                ),
        },
        {
            label: 'Featured',
            align: 'center',
            render: (m) => (m.isFeatured ? '⭐' : '—'),
        },
        {
            label: 'Actions',
            align: 'right',
            render: (m) => (
                <RowActions
                    onEdit={() => query.openEdit(m.id)}
                    onDelete={() => remove.ask(m)}
                />
            ),
        },
    ];

    if (filters.edit) {
        return (
            <CMSLayout
                title="Edit Media Coverage"
                breadcrumb="Media Coverage Management / Manage Media / Edit"
            >
                <div className="page-header">
                    <h2>Edit Media Coverage</h2>
                    <p>Update an existing media coverage entry</p>
                    <div className="gold-line" />
                </div>
                <BackToList onClick={query.closeEdit} />
                {editing ? (
                    <MediaEditForm
                        key={`${editing.id}-${formVersion}`}
                        item={editing}
                        onSaved={() => setFormVersion((v) => v + 1)}
                        onBack={query.closeEdit}
                    />
                ) : (
                    <EditItemMissing
                        noun="media entry"
                        onBack={query.closeEdit}
                    />
                )}
            </CMSLayout>
        );
    }

    return (
        <CMSLayout
            title="Manage Media Coverage"
            breadcrumb="Media Coverage Management / Manage Media"
        >
            <ManageHeader
                title="Manage Media Coverage"
                description="Search, edit or delete media coverage entries"
                addRoute="media-add"
                addLabel="Add Media"
            />

            <div className="section-card">
                <ManageToolbar
                    search={filters.search}
                    onSearch={(search) => query.filter({ search })}
                    placeholder="Search by title..."
                    total={mediaItems.total}
                    noun={['entry', 'entries']}
                />

                <ManageTable
                    columns={columns}
                    rows={mediaItems.data}
                    emptyMessage="No media coverage entries yet."
                    isFiltered={!!filters.search}
                    onClearFilters={() => query.filter({ search: '' })}
                />

                <ManagePagination
                    paginator={mediaItems}
                    onPage={query.goToPage}
                />
            </div>

            <ConfirmDeleteModal
                open={!!remove.target}
                title="Delete Media Entry"
                itemName={remove.target?.media_title ?? ''}
                warning="This action is irreversible. The media coverage entry will be permanently deleted."
                confirmLabel="🗑️ Delete Media"
                processing={remove.processing}
                onCancel={remove.cancel}
                onConfirm={remove.confirm}
            />
        </CMSLayout>
    );
}
