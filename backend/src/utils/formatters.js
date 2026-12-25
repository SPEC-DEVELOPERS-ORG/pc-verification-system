const toIsoTimestamp = (value) => {
    if (!value) {
        return null;
    }
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
};

export const formatStudent = (row) => ({
    id: row.student_id ?? row.id,
    universityId: row.university_id,
    fullName: row.full_name,
    department: row.department,
    academicYear: row.academic_year,
    studentPhoto: row.profile_photo
});

export const formatComputer = (row) => ({
    id: row.computer_id ?? row.id,
    serialNumber: row.serial_number,
    brand: row.brand,
    model: row.model,
    status: row.status,
    registeredAt: toIsoTimestamp(row.registered_at)
});
