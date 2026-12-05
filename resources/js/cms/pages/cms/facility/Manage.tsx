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
import type { Facility } from '@/cms/types/cms';
import { useFieldLimits } from '@/hooks/useFieldLimits';

interface FacilityRow extends Facility {
    projects_count: number;
}

interface Props {
    facilities: Paginated<FacilityRow>;
    filters: { search: string; edit: number | null };
    editing: Facility | null;
}

function FacilityEditForm({
    facility,
    onSaved,
}: {
    facility: Facility;
    onSaved: () => void;
}) {
    const limits = useFieldLimits();
    const { data, setData, post, processing, errors } = useForm({
        id: String(facility.id),
        name: facility.name,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('facility-update-store'), {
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
                Edit Facility
            </div>
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <FieldLabel value={data.name} max={limits['facility.name']}>
                        Facility Name{' '}
                        <span style={{ color: '#FF8080' }}>*</span>
                    </FieldLabel>
                    <input
                        type="text"
                        maxLength={limits['facility.name']}
                        value={data.name}
                        onChange={(e) => setData('name', e.target.value)}
                        placeholder="Enter facility name..."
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
                </div>

                <button
                    type="submit"
                    className="btn-primary"
                    disabled={processing}
                >
                    {processing ? 'Updating...' : 'Update Facility'}
                </button>
            </form>
        </div>
    );
}

export default function FacilityManage({
    facilities,
    filters,
    editing,
}: Props) {
    const query = useManageQuery('facility-manage', {
        search: filters.search,
        page: facilities.current_page,
        edit: filters.edit,
    });
    // Bumped after a save so the form remounts with the saved data.
    const [formVersion, setFormVersion] = useState(0);
    const remove = useDeleteConfirm<FacilityRow>('facility-destroy', (f) => ({
        id: f.id,
    }));

    const columns: ManageColumn<FacilityRow>[] = [
        {
            label: 'Facility',
            render: (f) => <span className="manage-primary">{f.name}</span>,
        },
        {
            label: 'Used in',
            render: (f) =>
                `${f.projects_count} ${f.projects_count === 1 ? 'project' : 'projects'}`,
        },
        {
            label: 'Actions',
            align: 'right',
            render: (f) => (
                <RowActions
                    onEdit={() => query.openEdit(f.id)}
                    onDelete={() => remove.ask(f)}
                />
            ),
        },
    ];

    if (filters.edit) {
        return (
            <CMSLayout
                title="Edit Facility"
                breadcrumb="Project Configuration / Facility Config / Manage / Edit"
            >
                <div className="page-header">
                    <h2>Edit Facility</h2>
                    <p>Update an existing facility</p>
                    <div className="gold-line" />
                </div>
                <BackToList onClick={query.closeEdit} />
                {editing ? (
                    <FacilityEditForm
                        key={`${editing.id}-${formVersion}`}
                        facility={editing}
                        onSaved={() => setFormVersion((v) => v + 1)}
                    />
                ) : (
                    <EditItemMissing noun="facility" onBack={query.closeEdit} />
                )}
            </CMSLayout>
        );
    }

    return (
        <CMSLayout
            title="Manage Facilities"
            breadcrumb="Project Configuration / Facility Config / Manage"
        >
            <ManageHeader
                title="Manage Facilities"
                description="Search, edit or delete facility options"
                addRoute="facility-add"
                addLabel="Add Facility"
            />

            <div className="section-card">
                <ManageToolbar
                    search={filters.search}
                    onSearch={(search) => query.filter({ search })}
                    placeholder="Search facilities..."
                    total={facilities.total}
                    noun={['facility', 'facilities']}
                />

                <ManageTable
                    columns={columns}
                    rows={facilities.data}
                    emptyMessage="No facilities added yet."
                    isFiltered={!!filters.search}
                    onClearFilters={() => query.filter({ search: '' })}
                />

                <ManagePagination
                    paginator={facilities}
                    onPage={query.goToPage}
                />
            </div>

            <ConfirmDeleteModal
                open={!!remove.target}
                title="Delete Facility"
                itemName={remove.target?.name ?? ''}
                warning="This action is irreversible. This facility will be removed from all associated projects."
                confirmLabel="🗑️ Delete Facility"
                processing={remove.processing}
                onCancel={remove.cancel}
                onConfirm={remove.confirm}
            />
        </CMSLayout>
    );
}
