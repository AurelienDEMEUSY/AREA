# Build context: poc/01-backend-frameworks
FROM golang:1.27.4 AS build
WORKDIR /src
COPY candidates/go-huma/go.mod candidates/go-huma/go.sum ./
RUN go mod download
COPY candidates/go-huma/*.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /app . \
 && echo "{\"deps\": $(go list -deps -f '{{with .Module}}{{.Path}}{{end}}' . | sort -u | grep -vc '^poc/'), \"install_kb\": $(du -sk $(go env GOMODCACHE) | cut -f1)}" > /meta.json

FROM gcr.io/distroless/static-debian13
WORKDIR /app
COPY --from=build /app /app/server
COPY --from=build /meta.json /meta.json
COPY shared/about.json ./
CMD ["/app/server"]
