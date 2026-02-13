package utils

import (
	"crypto/sha256"
	"encoding/hex"

	"github.com/gin-gonic/gin"
)

type APIError struct {
	Error string `json:"error"`
}

func ComputeHash(content []byte) string {
	hash := sha256.Sum256(content)
	return hex.EncodeToString(hash[:])
}

func SendError(c *gin.Context, code int, message string, err error) {
	if err != nil {
		c.Error(err)
	}
	c.JSON(code, APIError{Error: message})
}

func SendJSON(c *gin.Context, code int, data interface{}) {
	c.JSON(code, data)
}
