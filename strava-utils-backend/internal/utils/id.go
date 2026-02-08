package utils

import (
	"github.com/google/uuid"
)

func GenerateTrackID() string {
	return uuid.New().String()
}
