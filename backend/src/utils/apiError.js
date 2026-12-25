export class ApiError extends Error {
    constructor(statusCode, message, code = undefined) {
        super(message);
        this.name = "ApiError";
        this.statusCode = statusCode;
        this.code = code;
    }
}
 