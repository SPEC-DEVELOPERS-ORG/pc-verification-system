import { ApiError } from "../utils/apiError.js";
import {
    validateComputerBrand,
    validateComputerModel,
    validateComputerStatus,
    validateFullName,
    validatePositiveIntId,
    validateSerialNumber,
    validateUniversityId
} from "../utils/validators.js";

const ensureBodyObject = (req) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        throw new ApiError(400, "A JSON request body is required.", "VALIDATION_ERROR");
    }
    return req.body;
};

export const validateLookupQuery = (req, res, next) => {
    const serialResult = validateSerialNumber(req.query?.serialNumber);
    if (!serialResult.valid) {
        return next(new ApiError(400, serialResult.message, "VALIDATION_ERROR"));
    }

    req.validated = {
        ...req.validated,
        serialNumber: serialResult.value
    };
    return next();
};

export const validateListComputersQuery = (req, res, next) => {
    const universityIdResult = validateUniversityId(req.query?.universityId);
    if (!universityIdResult.valid) {
        return next(new ApiError(400, universityIdResult.message, "VALIDATION_ERROR"));
    }

    const statusResult = validateComputerStatus(req.query?.status);
    if (!statusResult.valid) {
        return next(new ApiError(400, statusResult.message, "VALIDATION_ERROR"));
    }

    req.validated = {
        ...req.validated,
        universityId: universityIdResult.value,
        status: statusResult.value
    };
    return next();
};

export const validateComputerIdParam = (req, res, next) => {
    const idResult = validatePositiveIntId(req.params?.id, "Computer ID");
    if (!idResult.valid) {
        return next(new ApiError(400, idResult.message, "VALIDATION_ERROR"));
    }

    req.validated = {
        ...req.validated,
        computerId: idResult.value
    };
    return next();
};

export const validateVerifyStudentBody = (req, res, next) => {
    let body;
    try {
        body = ensureBodyObject(req);
    } catch (err) {
        return next(err);
    }

    const fullNameResult = validateFullName(body.fullName, "Student full name");
    if (!fullNameResult.valid) {
        return next(new ApiError(400, fullNameResult.message, "VALIDATION_ERROR"));
    }

    const universityIdResult = validateUniversityId(body.universityId);
    if (!universityIdResult.valid) {
        return next(new ApiError(400, universityIdResult.message, "VALIDATION_ERROR"));
    }

    req.validated = {
        ...req.validated,
        fullName: fullNameResult.value,
        universityId: universityIdResult.value
    };
    return next();
};

export const validateRegisterComputerBody = (req, res, next) => {
    let body;
    try {
        body = ensureBodyObject(req);
    } catch (err) {
        return next(err);
    }

    const fullNameResult = validateFullName(body.studentFullName, "Student full name");
    if (!fullNameResult.valid) {
        return next(new ApiError(400, fullNameResult.message, "VALIDATION_ERROR"));
    }

    const universityIdResult = validateUniversityId(body.universityId);
    if (!universityIdResult.valid) {
        return next(new ApiError(400, universityIdResult.message, "VALIDATION_ERROR"));
    }

    const brandResult = validateComputerBrand(body.brand);
    if (!brandResult.valid) {
        return next(new ApiError(400, brandResult.message, "VALIDATION_ERROR"));
    }

    const modelResult = validateComputerModel(body.model);
    if (!modelResult.valid) {
        return next(new ApiError(400, modelResult.message, "VALIDATION_ERROR"));
    }

    const serialResult = validateSerialNumber(body.serialNumber);
    if (!serialResult.valid) {
        return next(new ApiError(400, serialResult.message, "VALIDATION_ERROR"));
    }

    req.validated = {
        ...req.validated,
        studentFullName: fullNameResult.value,
        universityId: universityIdResult.value,
        brand: brandResult.value,
        model: modelResult.value,
        serialNumber: serialResult.value
    };
    return next();
};
