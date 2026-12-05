import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { route } from 'ziggy-js';
import { FieldLabel } from '@/cms/components/FieldLabel';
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
import CMSLayout from '@/cms/layouts/CMSLayout';
import type { Tag } from '@/cms/types/cms';
import { useFieldLimits } from '@/hooks/useFieldLimits';

interface TagRow extends Tag {
    projects_count: number;
}

interface Props {
    tags: Paginated<TagRow>;
    filters: { search: string; edit: number | null };
    editing: Tag | null;
}

function TagEditForm({ tag, onSaved }: { tag: Tag; onSaved: () => void }) {
    const limits = useFieldLimits();
    const { data, setData, post, processing, errors } = useForm({
        id: String(tag.id),
        name: tag.name,
        description: tag.description ?? '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('tag-update-store'), {
            preserveScroll: true,
            onSuccess: onSaved,
        });
    };

    return (
        <div className="section-card">
            <div className="section-title">
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                >
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit Tag
            </div>
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <FieldLabel value={data.name} max={limits['tag.name']}>
                        Tag Name <span style={{ color: '#FF8080' }}>*</span>
                    </FieldLabel>
                    <input
                        type="text"
                        maxLength={limits['tag.name']}
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        placeholder="Enter tag name..."
                    />
                    {errors.name && (
                        <p
                            style={{
                                color: '#FF8080',
                                fontSize: '0.75rem',
                                marginTop: 5,
                            }}
                        >
                            {errors.name}
                        </p>
                    )}
                    <p
                        style={{
                            fontSize: '0.72rem',
                            color: 'var(--muted)',
                            marginTop: 5,
                        }}
                    >
                        Slug will be auto-updated from the name.
                    </p>
                </div>

                <div className="form-group">
                    <FieldLabel
                        value={data.description}
                        max={limits['tag.description']}
                    >
                        Description{' '}
                        <span
                            style={{ color: 'var(--muted)', fontWeight: 400 }}
                        >
                            (optional)
                        </span>
                    </FieldLabel>
                    <textarea
                        maxLength={limits['tag.description']}
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        placeholder="Brief description of this tag..."
                    />
                    {errors.description && (
                        <p
                            style={{
                                color: '#FF8080',
                                fontSize: '0.75rem',
                                marginTop: 5,
                            }}
                        >
                            {errors.description}
                        </p>
                    )}
                </div>

                <button
                    type="submit"
                    className="btn-primary"
                    disabled={processing}
                >
                    {processing ? 'Updating...' : 'Update Tag'}
                </button>
            </form>
        </div>
    );
}

export default function TagManage({ tags, filters, editing }: Props) {
    const query = useManageQuery('tag-manage', {
        search: filters.search,
        page: tags.current_page,
        edit: filters.edit,
    });
    // Bumped after a save so the form remounts with the saved data.
    const [formVersion, setFormVersion] = useState(0);
    const remove = useDeleteConfirm<TagRow>('tag-destroy', (t) => ({
        id: t.id,
    }));

    const columns: ManageColumn<TagRow>[] = [
        {
            label: 'Tag',
            render: (t) => <span className="manage-primary">{t.name}</span>,
        },
        {
            label: 'Description',
            render: (t) => (
                <span
                    title={t.description ?? ''}
                    style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        maxWidth: 420,
                    }}
                >
                    {t.description || '—'}
                </span>
            ),
        },
        {
            label: 'Used in',
            render: (t) => (
                <span style={{ whiteSpace: 'nowrap' }}>
                    {t.projects_count}{' '}
                    {t.projects_count === 1 ? 'project' : 'projects'}
                </span>
            ),
        },
        {
            label: 'Actions',
            align: 'right',
            render: (t) => (
                <RowActions
                    onEdit={() => query.openEdit(t.id)}
                    onDelete={() => remove.ask(t)}
                />
            ),
        },
    ];

    if (filters.edit) {
        return (
            <CMSLayout
                title="Edit Tag"
                breadcrumb="Project Configuration / Tag Config / Manage / Edit"
            >
                <div className="page-header">
                    <h2>Edit Tag</h2>
                    <p>Update an existing tag</p>
                    <div className="gold-line" />
                </div>
                <BackToList onClick={query.closeEdit} />
                {editing ? (
                    <TagEditForm
                        key={`${editing.id}-${formVersion}`}
                        tag={editing}
                        onSaved={() => setFormVersion((v) => v + 1)}
                    />
                ) : (
                    <EditItemMissing noun="tag" onBack={query.closeEdit} />
                )}
            </CMSLayout>
        );
    }

    return (
        <CMSLayout
            title="Manage Tags"
            breadcrumb="Project Configuration / Tag Config / Manage"
        >
            <ManageHeader
                title="Manage Tags"
                description="Search, edit or delete project tags"
                addRoute="tag-add"
                addLabel="Add Tag"
            />

            <div className="section-card">
                <ManageToolbar
                    search={filters.search}
                    onSearch={(search) => query.filter({ search })}
                    placeholder="Search by name or description..."
                    total={tags.total}
                    noun={['tag', 'tags']}
                />

                <ManageTable
                    columns={columns}
                    rows={tags.data}
                    emptyMessage="No tags added yet."
                    isFiltered={!!filters.search}
                    onClearFilters={() => query.filter({ search: '' })}
                />

                <ManagePagination paginator={tags} onPage={query.goToPage} />
            </div>

            <ConfirmDeleteModal
                open={!!remove.target}
                title="Delete Tag"
                itemName={remove.target?.name ?? ''}
                details={
                    remove.target?.description ? (
                        <p
                            style={{
                                fontSize: '0.78rem',
                                color: 'var(--muted)',
                                marginTop: 6,
                            }}
                        >
                            {remove.target.description}
                        </p>
                    ) : undefined
                }
                warning="This action is irreversible. This tag will be removed from all associated projects."
                confirmLabel="🗑️ Delete Tag"
                processing={remove.processing}
                onCancel={remove.cancel}
                onConfirm={remove.confirm}
            />
        </CMSLayout>
    );
}
