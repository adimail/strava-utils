package utils

import (
	"github.com/gin-gonic/gin"
)

type APIError struct {
	Error string `json:"error"`
}

func SendError(c *gin.Context, code int, message string) {
	c.JSON(code, APIError{Error: message})
}

func SendJSON(c *gin.Context, code int, data interface{}) {
	c.JSON(code, data)
}
