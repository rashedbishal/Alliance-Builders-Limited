import { useState } from 'react';
import type { ManageColumn, Paginated } from '@/cms/components/ManageList';
import {
    BackToList,
    ConfirmDeleteModal,
    ManageHeader,
    ManagePagination,
    ManageTable,
    ManageToolbar,
    RowActions,
    useDeleteConfirm,
    useManageQuery,
} from '@/cms/components/ManageList';
import PropertyEditForm from '@/cms/components/property/PropertyEditForm';
import CMSLayout from '@/cms/layouts/CMSLayout';
import type { Facility, Location, ProjectType, Tag } from '@/cms/types/cms';

interface ProjectRow {
    id: number;
    name: string;
    project_id: string;
    handover_date: string | null;
    isFeatured: boolean | number;
    updated_at: string | null;
    project_type?: { id: number; name: string } | null;
    location?: { id: number; name: string } | null;
    image?: { path: string | null } | null;
    project_images_count: number;
}

interface Props {
    projects: Paginated<ProjectRow>;
    filters: { search: string; type: number | null; edit: number | null };
    types: ProjectType[];
    locations: Location[];
    facilities: Facility[];
    tags: Tag[];
}

// Same rule as the public property page's status badge.
const isReady = (handoverDate: string | null) =>
    !!handoverDate && new Date(handoverDate) <= new Date();

const formatDate = (value: string | null) =>
    value
        ? new Date(value).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
          })
        : '—';

export default function PropertyManage({
    projects,
    filters,
    types,
    locations,
    facilities,
    tags,
}: Props) {
    const query = useManageQuery('property-manage', {
        search: filters.search,
        type: filters.type,
        page: projects.current_page,
        edit: filters.edit,
    });
    // Bumped after a save so the form remounts and reloads the saved data.
    const [formVersion, setFormVersion] = useState(0);
    const remove = useDeleteConfirm<ProjectRow>('destroy-property', (p) => ({
        project_db_id: p.id,
    }));

    const columns: ManageColumn<ProjectRow>[] = [
        {
            label: '',
            width: 80,
            render: (p) =>
                p.image?.path ? (
                    <img
                        className="manage-thumb"
                        src={p.image.path}
                        alt=""
                        loading="lazy"
                    />
                ) : (
                    <div className="manage-thumb-empty">🏢</div>
                ),
        },
        {
            label: 'Property',
            render: (p) => (
                <>
                    <div className="manage-primary">{p.name}</div>
                    <div className="manage-sub">ID: {p.project_id || '—'}</div>
                </>
            ),
        },
        { label: 'Type', render: (p) => p.project_type?.name ?? '—' },
        { label: 'Location', render: (p) => p.location?.name ?? '—' },
        {
            label: 'Status',
            render: (p) =>
                isReady(p.handover_date) ? (
                    <span
                        className="badge"
                        style={{
                            background: 'rgba(50,180,100,0.15)',
                            color: '#80FFB0',
                            borderColor: 'rgba(50,180,100,0.35)',
                        }}
                    >
                        Ready
                    </span>
                ) : (
                    <span className="badge">Under construction</span>
                ),
        },
        {
            label: 'Featured',
            align: 'center',
            render: (p) => (p.isFeatured ? '⭐' : '—'),
        },
        {
            label: 'Photos',
            align: 'center',
            render: (p) => p.project_images_count,
        },
        {
            label: 'Updated',
            render: (p) => (
                <span style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>
                    {formatDate(p.updated_at)}
                </span>
            ),
        },
        {
            label: 'Actions',
            align: 'right',
            render: (p) => (
                <RowActions
                    onEdit={() => query.openEdit(p.id)}
                    onDelete={() => remove.ask(p)}
                />
            ),
        },
    ];

    if (filters.edit) {
        return (
            <CMSLayout
                title="Edit Property"
                breadcrumb="Property Management / Manage Properties / Edit"
            >
                <div className="page-header">
                    <h2>Edit Property</h2>
                    <p>Update the property's details, then save your changes</p>
                    <div className="gold-line" />
                </div>
                <BackToList onClick={query.closeEdit} />
                <PropertyEditForm
                    key={`${filters.edit}-${formVersion}`}
                    projectId={filters.edit}
                    types={types}
                    locations={locations}
                    facilities={facilities}
                    tags={tags}
                    onSaved={() => setFormVersion((v) => v + 1)}
                    onBack={query.closeEdit}
                />
            </CMSLayout>
        );
    }

    return (
        <CMSLayout
            title="Manage Properties"
            breadcrumb="Property Management / Manage Properties"
        >
            <ManageHeader
                title="Manage Properties"
                description="Search, edit or delete existing properties"
                addRoute="property-add"
                addLabel="Add Property"
            />

            <div className="section-card">
                <ManageToolbar
                    search={filters.search}
                    onSearch={(search) => query.filter({ search })}
                    placeholder="Search by name, project ID or address..."
                    total={projects.total}
                    noun={['property', 'properties']}
                >
                    <select
                        value={filters.type ?? ''}
                        onChange={(e) => query.filter({ type: e.target.value })}
                        aria-label="Filter by project type"
                    >
                        <option value="">All project types</option>
                        {types.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                </ManageToolbar>

                <ManageTable
                    columns={columns}
                    rows={projects.data}
                    emptyMessage="No properties yet."
                    isFiltered={!!filters.search || !!filters.type}
                    onClearFilters={() =>
                        query.filter({ search: '', type: '' })
                    }
                />

                <ManagePagination
                    paginator={projects}
                    onPage={query.goToPage}
                />
            </div>

            <ConfirmDeleteModal
                open={!!remove.target}
                title="Delete Property"
                itemName={remove.target?.name ?? ''}
                warning="This action is irreversible. All data for this property, including its images and property details, will be permanently deleted."
                confirmLabel="🗑️ Delete Property"
                processing={remove.processing}
                onCancel={remove.cancel}
                onConfirm={remove.confirm}
            />
        </CMSLayout>
    );
}
