
import mongoose from 'mongoose'

const withRetryWritesDisabled = (uri) => {
  const hashIndex = uri.indexOf('#')
  const base = hashIndex === -1 ? uri : uri.slice(0, hashIndex)
  const fragment = hashIndex === -1 ? '' : uri.slice(hashIndex)
  const updatedBase = /([?&])retryWrites=[^&]*$/i.test(base)
    ? base.replace(/([?&])retryWrites=[^&]*$/i, '$1retryWrites=false')
    : /([?&])retryWrites=[^&#]*(&|$)/i.test(base)
      ? base.replace(/([?&])retryWrites=[^&#]*(&|$)/i, '$1retryWrites=false$2')
      : `${base}${base.includes('?') ? '&' : '?'}retryWrites=false`

  return `${updatedBase}${fragment}`
}

const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing. Copy .env.example to .env and configure a MongoDB replica set.')
    const mongoUri = withRetryWritesDisabled(process.env.MONGO_URI)
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      retryWrites: false,
    })
    const hello = await mongoose.connection.db.admin().command({ hello: 1 })
    if (!hello.setName && hello.msg !== 'isdbgrid' && !hello.serviceId) {
      throw new Error(
        'EHMS requires MongoDB transactions, but MONGO_URI points to a standalone server. Configure a replica set or mongos; retryWrites=false alone is not sufficient.'
      )
    }
    console.log('MongoDB connected successfully')
  } catch (error) {
    console.error('MongoDB connection failed:', error.message)
    throw error
  }
}

export default connectDB
